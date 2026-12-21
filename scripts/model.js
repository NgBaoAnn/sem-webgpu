import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { mkdir, rename, rm } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { model } from '../src/local/config.js'

async function digest(file) {
  const hash = createHash('sha256')
  for await (const data of createReadStream(file)) hash.update(data)
  return hash.digest('hex')
}

await mkdir('public/models/qwen/onnx', {recursive:true})
for (const [name, expected] of Object.entries(model.sha256)) {
  const path = 'public/models/qwen/' + name
  const actual = await digest(path).catch(error => {
    if (error.code !== 'ENOENT') throw error
  })
  if (actual !== expected) {
    const tmp = path + '.part'
    try {
      execFileSync('curl', ['-fL', '--retry', '3', '-o', tmp,
        'https://huggingface.co/' + model.id + '/resolve/' + model.revision + '/' + name],
        {stdio:'inherit'})
      if (await digest(tmp) !== expected) throw Error('SHA-256 mismatch: ' + name)
      await rename(tmp, path)
    } finally {
      await rm(tmp, {force:true})
    }
  }
  console.log('SHA-256 OK', name)
}
