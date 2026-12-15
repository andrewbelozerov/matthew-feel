import {test} from 'node:test'
import assert from 'node:assert/strict'
import {plot} from '../src/plot.js'
const t=Date.parse('2026-12-14T00:00:00+04:00')
const point=(authorId,h)=>({authorId,role:'child',score:2,createdAt:t+h*3600000})
test('4h inclusive, no midnight line',()=>{
 const {lines}=plot([0,4,8.01,24].map(h=>point('a',h)))
 assert.deepEqual(lines.map(l=>l.long),[false,true])
})
test('individual gap, separate child authors',()=>{
 const rows=[point('child',10),point('parent',11),point('child',14),point('parent',15)]
 const {lines}=plot(rows,[{authorId:'child',start:t+12*3600000,end:t+13*3600000}])
 assert.deepEqual(lines.map(l=>[l.from.row.authorId,l.to.row.authorId]),[['parent','parent']])
})
