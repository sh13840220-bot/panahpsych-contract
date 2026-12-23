import {readVideoResult} from './video-result.ts'
const data = {uid:'test',status:true,asr:{state:true},verification:{result:true},liveness:{result:true}}
const ok = {errorCode:'',errorMessage:'',data}
const cases: [number, unknown, string][] = [
  [200,ok,'verified'],[200,{},'unavailable'],[200,{...ok,data:{...data,status:false}},'failed'],
  [200,{...ok,data:{...data,uid:'other'}},'unmatched'],
  [200,{...ok,data:{...data,asr:{}}},'inconclusive'],
  [200,{...ok,data:{...data,liveness:{result:false}}},'inconclusive'],
  [200,{...ok,data:{...data,verification:{result:false}}},'inconclusive'],
  [200,{...ok,data:{...data,status:'true'}},'inconclusive'],
  [503,ok,'unavailable'],[429,null,'rate_limited'],[422,{errorCode:'120'},'wallet_error']
]
for (const [http,body,expected] of cases) {
  if (readVideoResult(http,body,'test') !== expected) throw Error(expected)
}
console.log(cases.length,'checks passed')
