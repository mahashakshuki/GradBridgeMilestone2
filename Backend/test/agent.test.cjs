const {test}=require('node:test');
const assert=require('node:assert/strict');
const date=new Date('2026-12-12T00:00:00Z');
const profile={major:'Computer Science',gpa:3.5,ielts:7,toefl:null,budget:15000,preferredCountries:['Canada'],interests:['AI']};
const program={id:'a',field:'Computer Science',country:'Canada',minGpa:3.2,languageReq:{ielts:7,toefl:95},tuition:12000,deadline:'2027-02-01',tags:['AI'],optedIn:true};
const c={budget:15000,minimum:80,limit:2};
test('submission policy rejects unknowns, expired deadlines, catalog listings and nonparticipants',async()=>{
  const {eligible}=await import('../agent-policy.mjs');
  assert.equal(eligible(profile,program,c,date),true);
  for(const p of [{...program,optedIn:false},{...program,demoCatalog:true},{...program,catalog:{}},{...program,deadline:'2026-12-11'},{...program,minGpa:3.6},{...program,tuition:16000}]) assert.equal(eligible(profile,p,c,date),false);
  assert.equal(eligible({...profile,budget:null},program,c,date),false);
  assert.equal(eligible({...profile,ielts:null},program,c,date),false);
});
test('Gemini agent calls tools in order and preserves model response metadata',async()=>{
  const {runModel}=await import('../ai-provider.mjs');
  const calls=[];let turn=0;
  const fetcher=async(_url,opts)=>{
    const b=JSON.parse(opts.body);
    if(turn++===0)return {ok:true,json:async()=>({candidates:[{content:{role:'model',parts:[{functionCall:{name:'list_candidates',args:{}},thoughtSignature:'signature'}]}}]})};
    assert.equal(b.contents[1].parts[0].thoughtSignature,'signature');
    assert.equal(b.contents[2].parts[0].functionResponse.name,'list_candidates');
    return {ok:true,json:async()=>({candidates:[{content:{role:'model',parts:[{functionCall:{name:'submit_applications',args:{ids:['a']}}}]}}]})};
  };
  const result=await runModel({settings:{provider:'gemini',model:'test',key:'test'},limit:1,fetcher,invoke:async(name,args)=>{calls.push([name,args]);return name==='list_candidates'?{candidates:[{id:'a'}]}:{receipts:[{id:'receipt'}]};}});
  assert.deepEqual(calls,[['list_candidates',{}],['submit_applications',{ids:['a']}]]);
  assert.equal(result.submitted,true);
});
test('model cannot submit before inspecting candidates',async()=>{
  const {runModel}=await import('../ai-provider.mjs');
  let turn=0;
  await assert.rejects(runModel({settings:{provider:'gemini',model:'test',key:'test'},limit:1,fetcher:async()=>({ok:true,json:async()=>({candidates:[{content:{role:'model',parts:turn++===0?[{functionCall:{name:'submit_applications',args:{ids:['a']}}}]:[{text:'done'}]}}]})}),invoke:async()=>assert.fail('unexpected tool')}),/before inspection/);
});
test('consent and limits are validated',()=>{
  const {constraints}=require('../application-agent');
  assert.throws(()=>constraints({consent:false,limit:1,budget:10000,minimum:80}));
  assert.throws(()=>constraints({consent:true,limit:4,budget:10000,minimum:80}));
  assert.equal(constraints({consent:true,limit:1,budget:10000,minimum:80}).limit,1);
});

test('Ollama Cloud returns a tool result and then submits',async()=>{
  const {runModel}=await import('../ai-provider.mjs');
  let turn=0;const calls=[];
  const fetcher=async(url,opts)=>{
    assert.equal(url,'https://ollama.com/api/chat');
    const b=JSON.parse(opts.body);
    if(turn++===0)return {ok:true,json:async()=>({message:{role:'assistant',tool_calls:[{function:{name:'list_candidates',arguments:{}}}]}})};
    assert.equal(b.messages.at(-1).tool_name,'list_candidates');
    return {ok:true,json:async()=>({message:{role:'assistant',tool_calls:[{function:{name:'submit_applications',arguments:{ids:['a']}}}]}})};
  };
  await runModel({settings:{provider:'ollama',model:'test',key:'test'},limit:1,fetcher,invoke:async(name)=>{calls.push(name);return {};}});
  assert.deepEqual(calls,['list_candidates','submit_applications']);
});
