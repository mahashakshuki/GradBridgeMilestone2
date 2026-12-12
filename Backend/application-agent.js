const { HttpError, id, object } = require('./validation');

const selected = `
 SELECT p.id, p.details, a.enabled AS "optedIn"
 FROM gradbridge.programs p
 JOIN gradbridge.agent_programs a ON a.program_id=p.id AND a.enabled
 JOIN gradbridge.users u ON u.id=p.school_id AND u.role='school' AND u.password_hash<>'!'
 WHERE p.archived_at IS NULL`;
const view = row => ({...row.details,id:row.id,optedIn:row.optedIn});
const allowlisted = user => (process.env.AGENT_DEMO_EMAILS || '').split(',').map(s=>s.trim().toLowerCase()).includes(user.email.toLowerCase());
const enabled = () => process.env.AGENT_ENABLED === 'true';
function requireDemo(req) {
  if (!enabled() || !allowlisted(req.user)) throw new HttpError(403,'Autopilot is disabled or your account is not on the demo allowlist.');
}
function constraints(body) {
  object(body);
  if (body.consent !== true || !Number.isInteger(body.limit) || body.limit<1 || body.limit>3 ||
      typeof body.budget!=='number' || !Number.isFinite(body.budget) || body.budget<0 || body.budget>200000 ||
      !Number.isInteger(body.minimum) || body.minimum<60 || body.minimum>100) throw new HttpError(400,'Invalid constraints or missing consent.');
  return {limit:body.limit,budget:body.budget,minimum:body.minimum,consent:true,scope:'profile-only internal application; AI processing and email'};
}
async function tx(db, fn) {
  const c=await db.connect();
  try { await c.query('BEGIN'); const result=await fn(c); await c.query('COMMIT'); return result; }
  catch(e) { await c.query('ROLLBACK'); throw e; } finally { c.release(); }
}
async function receiptEmail(user, run, apps, signal) {
  if (!apps.length) return {status:'not_needed'};
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) return {status:'not_configured'};
  // Demo allowlist fixes recipients to authorized, preverified test addresses.
  if (!allowlisted(user)) return {status:'blocked'};
  const text='GradBridge recorded the following profile-only applications in its participating school portal. These are not external university submissions or admission offers.\n\n'+apps.map(a=>a.program_title+' — receipt '+a.id).join('\n');
  const r=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+process.env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':'gradbridge-agent-'+run},body:JSON.stringify({from:process.env.EMAIL_FROM,to:[user.email],subject:'GradBridge application receipts',text}),signal});
  if (!r.ok) return {status:'provider_rejected'};
  const result=await r.json();
  return result.id?{status:'accepted_by_provider',id:result.id}:{status:'unknown'};
}
function installApplicationAgent(app,db,student,school,getProfile) {
  app.get('/api/agent/status',student,async(req,res)=>{
    res.json({enabled:enabled()&&allowlisted(req.user)});
  });
  app.get('/api/agent/runs',student,async(req,res)=>{
    if(!enabled() || !allowlisted(req.user)) return res.json([]);
    const {rows}=await db.query(`
      SELECT r.id,r.status,r.provider,r.events,r.email_status,r.created_at,r.finished_at,
        COALESCE((SELECT jsonb_agg(jsonb_build_object('id',a.id,'program_title',a.program_title,'created_at',a.created_at))
        FROM gradbridge.agent_applications a WHERE a.run_id=r.id),'[]'::jsonb) AS applications
      FROM gradbridge.agent_runs r WHERE student_id=$1 ORDER BY created_at DESC LIMIT 20`,[req.user.id]);
    res.json(rows);
  });
  app.get('/api/agent/school',school,async(req,res)=>{
    if(!enabled()||!allowlisted(req.user)) return res.json({enabled:false,programs:[],applications:[]});
    const {rows:programs}=await db.query(`SELECT p.id,p.details->>'title' AS title,COALESCE(a.enabled,false) AS enabled
      FROM gradbridge.programs p LEFT JOIN gradbridge.agent_programs a ON a.program_id=p.id
      WHERE p.school_id=$1 AND p.archived_at IS NULL ORDER BY title`,[req.user.id]);
    const {rows:applications}=await db.query(`SELECT a.id,a.program_title,a.profile_snapshot,a.created_at,u.name,u.email
      FROM gradbridge.agent_applications a JOIN gradbridge.programs p ON p.id=a.program_id
      JOIN gradbridge.users u ON u.id=a.student_id WHERE p.school_id=$1 ORDER BY a.created_at DESC LIMIT 100`,[req.user.id]);
    res.json({enabled:true,programs,applications});
  });
  app.put('/api/agent/school/programs/:id',school,async(req,res)=>{
    requireDemo(req);
    if(typeof req.body?.enabled!=='boolean') throw new HttpError(400,'Expected enabled boolean.');
    const r=await db.query(`INSERT INTO gradbridge.agent_programs(program_id,enabled)
      SELECT id,$3 FROM gradbridge.programs WHERE id=$1 AND school_id=$2 AND archived_at IS NULL
      ON CONFLICT(program_id) DO UPDATE SET enabled=EXCLUDED.enabled RETURNING program_id`,[id(req.params.id),req.user.id,req.body.enabled]);
    if(!r.rowCount) throw new HttpError(404,'Program unavailable.');
    res.json({enabled:req.body.enabled});
  });
  app.post('/api/agent/runs',student,async(req,res)=>{
    requireDemo(req);
    const c=constraints(req.body);
    const { config,runModel }=await import('./ai-provider.mjs');
    const { eligible,candidateList }=await import('./agent-policy.mjs');
    let settings;
    try { settings=config(); } catch { throw new HttpError(503,'AI provider is not configured.'); }
    const profile=await getProfile(req.user.id);
    if(!profile) throw new HttpError(400,'Save your profile first.');
    const run=await tx(db,async client=>{
      await client.query('SELECT id FROM gradbridge.users WHERE id=$1 FOR UPDATE',[req.user.id]);
      await client.query("UPDATE gradbridge.agent_runs SET status='interrupted',finished_at=now(),email_status=CASE WHEN email_status='sending' THEN 'unknown' ELSE email_status END WHERE student_id=$1 AND status='running' AND created_at<now()-interval '5 minutes'",[req.user.id]);
      const recent=await client.query("SELECT 1 FROM gradbridge.agent_runs WHERE student_id=$1 AND (status='running' OR created_at>now()-interval '1 minute')",[req.user.id]);
      if(recent.rowCount) throw new HttpError(429,'A run is active or was recently started.');
      const daily=await client.query("SELECT count(*)::int AS n FROM gradbridge.agent_runs WHERE student_id=$1 AND created_at>now()-interval '24 hours'",[req.user.id]);
      if(daily.rows[0].n>=5) throw new HttpError(429,'Daily demo run limit reached.');
      return (await client.query('INSERT INTO gradbridge.agent_runs(student_id,provider,consent) VALUES($1,$2,$3) RETURNING id',[req.user.id,settings.provider,c])).rows[0].id;
    });
    const log=async (tool,result)=>db.query('UPDATE gradbridge.agent_runs SET events=events || $2::jsonb WHERE id=$1',[run,JSON.stringify([{tool,result,at:new Date().toISOString()}])]);
    const signal=AbortSignal.timeout(35000);
    let candidates=[], status='completed', email={status:'not_sent'};
    try {
      await runModel({settings,limit:c.limit,signal,invoke:async(name,args)=>{
        if(name==='list_candidates'){
          const rows=await db.query(selected+' AND NOT EXISTS(SELECT 1 FROM gradbridge.agent_applications x WHERE x.student_id=$1 AND x.program_id=p.id)',[req.user.id]);
          candidates=candidateList(profile,rows.rows.map(view),c);
          await log(name,{count:candidates.length});
          return {candidates};
        }
        const ids=args?.ids;
        if(!Array.isArray(ids)||ids.length<1||ids.length>c.limit||new Set(ids).size!==ids.length||ids.some(x=>!candidates.some(p=>p.id===x))){
          await log(name,{error:'Invalid candidate selection'}); return {error:'Invalid candidate selection'};
        }
        const receipts=await tx(db,async client=>{
          const live=(await client.query('SELECT details FROM gradbridge.student_profiles WHERE student_id=$1 FOR SHARE',[req.user.id])).rows[0]?.details;
          const out=[];
          for(const programId of [...ids].sort()){
            signal.throwIfAborted();
            const row=(await client.query(selected+' AND p.id=$1 FOR SHARE OF p,a,u',[programId])).rows[0];
            if(!row||JSON.stringify(live)!==JSON.stringify(profile)||!eligible(live,view(row),c)) continue;
            const r=await client.query(`INSERT INTO gradbridge.agent_applications(run_id,student_id,program_id,profile_snapshot,program_title)
              VALUES($1,$2,$3,$4,$5) ON CONFLICT(student_id,program_id) DO NOTHING RETURNING id,program_title`,[run,req.user.id,programId,live,row.details.title]);
            if(r.rowCount)out.push(r.rows[0]);
          }
          return out;
        });
        await log(name,{receipts:receipts.map(r=>r.id)});
        return {receipts:receipts.map(r=>({id:r.id}))};
      }});
    } catch { status='failed'; await log('agent',{error:'Execution interrupted or provider failed'}); }
    const {rows:apps}=await db.query('SELECT id,program_title,created_at FROM gradbridge.agent_applications WHERE run_id=$1 ORDER BY created_at',[run]);
    if(status==='failed'&&apps.length)status='partial';
    if(status==='completed'&&candidates.length&&!apps.length)status='partial';
    if(apps.length){
      await db.query("UPDATE gradbridge.agent_runs SET email_status='sending' WHERE id=$1",[run]);
      try { email=await receiptEmail(req.user,run,apps,AbortSignal.timeout(8000)); }
      catch { email={status:'unknown'}; }
    } else email={status:'not_needed'};
    await db.query('UPDATE gradbridge.agent_runs SET status=$2,email_status=$3,email_id=$4,finished_at=now() WHERE id=$1',[run,status,email.status,email.id||null]);
    res.json({id:run,status,applications:apps,email_status:email.status});
  });
}
module.exports={installApplicationAgent,constraints};
