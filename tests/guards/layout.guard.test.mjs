import { it } from 'node:test'
import assert from 'node:assert/strict'
import { propose } from '../../scripts/layout-discovery.mjs'

it('yalnız tam tarama ve bilinen taşma için sınırlı CSS önerir', () => {
  const rows = Array.from({length:12}, () => ({heading:false, debt:false, page:false}))
  assert.equal(propose(rows,''), '')
  assert.throws(() => propose(rows.slice(1),''))
  rows[0].page = true
  assert.throws(() => propose(rows,''))
  rows[0].debt = true
  const patch = propose(rows,'')
  assert.match(patch, /v-card-debt/)
  assert.doesNotMatch(patch, /v-heading/)
  assert.throws(() => propose(rows,patch))
  rows[1].heading = true
  assert.match(propose(rows,patch), /v-heading/)
})
