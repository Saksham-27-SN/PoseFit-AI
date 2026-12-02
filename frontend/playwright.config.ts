import { defineConfig } from '@playwright/test'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'

const port=8008
const database=resolve(mkdtempSync(resolve(tmpdir(),'posefit-e2e-')),'audit.sqlite3').replaceAll('\\','/')
export default defineConfig({
  testDir:'./e2e', timeout:45_000, fullyParallel:false, workers:1,
  use:{
    baseURL:'http://127.0.0.1:4173', browserName:'chromium', actionTimeout:10000, trace:'retain-on-failure',
    launchOptions:{executablePath:process.env.POSEFIT_CHROMIUM || undefined,args:['--use-fake-device-for-media-stream']},
  },
  webServer:[
    {command:`uv run --locked alembic upgrade head && uv run --locked uvicorn posefit.main:app --host 127.0.0.1 --port ${port}`,
      cwd:'../backend',url:`http://127.0.0.1:${port}/api/health`,env:{
        POSEFIT_DATABASE_URL:'sqlite:///'+database,POSEFIT_ORIGINS:'http://127.0.0.1:4173',POSEFIT_SECURE_COOKIE:'false',
      }},
    {command:'npm run dev -- --port 4173 --strictPort',url:'http://127.0.0.1:4173',
      env:{POSEFIT_API_TARGET:`http://127.0.0.1:${port}`}},
  ],
})
