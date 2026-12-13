import { useState } from 'react';
import PageHeader from '../components/PageHeader';
import { api } from '../services/api';
import { useAsync } from '../utils/useAsync';

export default function SchoolApplicationsPage(){
  const req=useAsync(()=>api.schoolApplications(),[]);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  async function change(program){
    setBusy(true);setError('');
    try{await api.setAgentProgram(program.id,!program.enabled);req.reload();}
    catch(e){setError(e.message);}
    finally{setBusy(false);}
  }
  return <>
    <PageHeader title="Received applications" subtitle="Profile-only GradBridge Autopilot applications for your own programs."/>
    <div className="container pb-5">
      {req.loading&&<p role="status">Loading…</p>}
      {(req.error||error)&&<p role="alert" className="alert alert-danger">{req.error?.message||error}</p>}
      {req.data&&!req.data.enabled&&<p className="alert alert-warning">The agent is disabled for this account.</p>}
      {req.data?.enabled&&<>
        <h2 className="h5">Participating programs</h2>
        <p>Opt in only to programs for which you accept profile-only submissions in this academic demo. You can disable participation at any time.</p>
        {req.data.programs.map(p=><div key={p.id} className="card mb-2"><div className="card-body d-flex flex-wrap align-items-center justify-content-between gap-2"><strong>{p.title}</strong><button type="button" disabled={busy||req.loading} className={'btn btn-sm '+(p.enabled?'btn-outline-danger':'btn-outline-primary')} onClick={()=>change(p)}>{p.enabled?'Disable participation':'Enable participation'}</button></div></div>)}
        <h2 className="h5 mt-4">Applications</h2>
        <button className="btn btn-outline-secondary btn-sm mb-3" onClick={req.reload}>Refresh</button>
        {!req.data.applications.length&&<p className="text-secondary">No applications received.</p>}
        {req.data.applications.map(a=><article className="card mb-3" key={a.id}><div className="card-body">
          <h3 className="h5">{a.program_title}</h3>
          <p>{a.name} · {a.email}</p>
          <p>{a.profile_snapshot.major} · GPA {a.profile_snapshot.gpa} · IELTS {a.profile_snapshot.ielts??'not entered'} · TOEFL {a.profile_snapshot.toefl??'not entered'}</p>
          <p className="small text-secondary mb-0">Receipt {a.id} · {new Date(a.created_at).toLocaleString()}</p>
        </div></article>)}
      </>}
    </div>
  </>;
}
