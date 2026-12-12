import { useState } from 'react';
import { Link } from 'react-router-dom';
import PageHeader from '../components/PageHeader';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { useAsync } from '../utils/useAsync';

const emailLabel = {accepted_by_provider:'Email accepted by provider (delivery not verified)',not_configured:'Email not configured',provider_rejected:'Email provider rejected request',unknown:'Email outcome unknown',not_needed:'No receipts to email',not_sent:'Not sent',sending:'Email in progress',blocked:'Email blocked'};
export default function AutopilotPage() {
  const {profile,profileReady}=useAuth();
  const status=useAsync(()=>api.agentStatus(),[]);
  const history=useAsync(()=>api.agentRuns(),[]);
  const [limit,setLimit]=useState(1);
  const [budget,setBudget]=useState('');
  const [minimum,setMinimum]=useState(80);
  const [consent,setConsent]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [result,setResult]=useState(null);
  async function start(event){
    event.preventDefault(); setBusy(true);setError('');setResult(null);setConsent(false);
    try{setResult(await api.startAgent({limit,budget:Number(budget),minimum,consent:true}));}
    catch(e){setError(e.message+' Check run history before starting again.');}
    finally{setBusy(false);history.reload();}
  }
  const ready=status.data?.enabled&&profileReady&&profile&&consent&&!busy&&budget!==''&&Number.isFinite(Number(budget))&&Number(budget)>=0&&Number(budget)<=200000;
  return <>
    <PageHeader title="GradBridge Autopilot" subtitle="An AI agent that acts within your authorized application limits."/>
    <div className="container pb-5">
      <div className="alert alert-info">Academic demo: profile-only submissions to participating GradBridge school accounts, not external university applications. No fees or documents are submitted.</div>
      {status.loading&&<p role="status">Checking agent availability…</p>}
      {status.error&&<p role="alert">{status.error.message}</p>}
      {status.data&&!status.data.enabled&&<p className="alert alert-warning">Autopilot is not enabled for this demo account. Contact the project team.</p>}
      {!profileReady?<p>Loading profile…</p>:!profile?<p><Link to="/profile">Complete your profile</Link> to use Autopilot.</p>:<div className="card mb-4"><div className="card-body"><h2 className="h5">Saved profile</h2><p className="mb-0">{profile.major} · GPA {profile.gpa} · IELTS {profile.ielts??'not entered'} · Annual budget {profile.budget==null?'not entered':'USD '+profile.budget}</p></div></div>}
      <form className="card mb-4" onSubmit={start}>
        <div className="card-body">
          <h2 className="h5">Authorize one agent run</h2>
          <div className="row g-3 mb-3">
            <div className="col-md-4"><label htmlFor="agent-limit" className="form-label">Maximum applications</label><select id="agent-limit" className="form-select" value={limit} onChange={e=>{setLimit(Number(e.target.value));setConsent(false);}} disabled={busy}>{[1,2,3].map(n=><option key={n} value={n}>{n}</option>)}</select></div>
            <div className="col-md-4"><label htmlFor="agent-budget" className="form-label">Annual tuition limit (USD)</label><input id="agent-budget" type="number" required min="0" max="200000" step="any" className="form-control" value={budget} onChange={e=>{setBudget(e.target.value);setConsent(false);}} disabled={busy}/></div>
            <div className="col-md-4"><label htmlFor="agent-minimum" className="form-label">Minimum match (%)</label><input id="agent-minimum" type="number" min="60" max="100" step="1" required className="form-control" value={minimum} onChange={e=>{setMinimum(Number(e.target.value));setConsent(false);}} disabled={busy}/></div>
          </div>
          <div className="form-check mb-3"><input id="agent-consent" type="checkbox" className="form-check-input" checked={consent} onChange={e=>setConsent(e.target.checked)} disabled={busy}/><label htmlFor="agent-consent" className="form-check-label">I authorize this one run to send candidate IDs, scores and tuition to the configured AI provider, submit my saved academic profile and account contact details to eligible opted-in school accounts, and email receipts to my account address. I understand that these are internal demo applications, not external admissions.</label></div>
          <button type="submit" className="btn btn-primary" disabled={!ready}>{busy?'Agent executing…':'Authorize and run Autopilot'}</button>
          {busy&&<p className="mt-2 mb-0" role="status">The agent is selecting candidates and executing validated tools. Keep this page open for this bounded run.</p>}
          {error&&<p className="alert alert-danger mt-3" role="alert">{error}</p>}
          {result&&<p className="alert alert-info mt-3" role="status">Run {result.status}: {result.applications.length} internal application(s). {emailLabel[result.email_status]||result.email_status}.</p>}
        </div>
      </form>
      <div className="d-flex justify-content-between align-items-center mb-3"><h2 className="h4 mb-0">Execution history</h2><button type="button" className="btn btn-outline-secondary btn-sm" onClick={history.reload}>Refresh</button></div>
      {history.loading&&<p role="status">Loading runs…</p>}
      {history.error&&<p role="alert">{history.error.message}</p>}
      {history.data?.length===0&&<p className="text-secondary">No runs recorded.</p>}
      {history.data?.map(run=><article className="card mb-3" key={run.id}><div className="card-body">
        <h3 className="h6">{run.provider} · {run.status} · {new Date(run.created_at).toLocaleString()}</h3>
        <p className="small text-secondary">{emailLabel[run.email_status]||run.email_status}</p>
        {run.events.map((event,i)=><p className="small mb-1" key={i}><strong>{event.tool}</strong>: {JSON.stringify(event.result)}</p>)}
        {run.applications.map(a=><div key={a.id} className="border-top pt-2 mt-2"><strong>{a.program_title}</strong><p className="small mb-0">Internal receipt: {a.id}</p></div>)}
      </div></article>)}
    </div>
  </>;
}
