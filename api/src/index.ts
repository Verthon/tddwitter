import { serve } from '@hono/node-server'

import { getEnv } from './infra/env.js'
import sql from './infra/db.js'
import { createApp } from './app.js'
import { passwordHasher } from './auth/password/passwordHasher.js'
import { createSQLAccountRepository } from './auth/repository/accountRepository.js'
import { createSQLSessionRepository } from './auth/repository/sessionRepository.js'
import { createRegisterService } from './auth/register/registerService.js'
import { createSessionService } from './auth/session/sessionService.js'
import { createSQLTimelineRepository } from './timeline/list/repository.js'
import { createTimelineService } from './timeline/list/timelineService.js'

const { PORT } = getEnv()

const accountRepository = createSQLAccountRepository(sql)

const app = createApp({
  registerService: createRegisterService({
    repository: accountRepository,
    hashPassword: passwordHasher.hash,
  }),
  sessionService: createSessionService({
    accountRepository,
    sessionRepository: createSQLSessionRepository(sql),
    verifyPassword: passwordHasher.verify,
  }),
  timelineService: createTimelineService({
    repository: createSQLTimelineRepository(sql),
  }),
})

serve({
  fetch: app.fetch,
  port: Number(PORT)
}, (info) => {
  console.log(`Server is running on http://localhost:${info.port}`)
})
