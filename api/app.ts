/**
 * Microservice Tracing Platform API Server
 */

import express, {
  type Request,
  type Response,
  type NextFunction,
} from 'express'
import cors from 'cors'
import path from 'path'
import dotenv from 'dotenv'
import { fileURLToPath } from 'url'

import traceRoutes from './routes/traceRoutes.js'
import metricRoutes from './routes/metricRoutes.js'
import topologyRoutes from './routes/topologyRoutes.js'
import alertRoutes from './routes/alertRoutes.js'
import dataRoutes from './routes/dataRoutes.js'

import { initializeDatabase } from './db/database.js'
import { alertEngineService } from './services/AlertEngineService.js'
import { dataCleanupService } from './services/DataCleanupService.js'
import { mockDataService } from './services/MockDataService.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

dotenv.config()

const app: express.Application = express()

app.use(cors())
app.use(express.json({ limit: '50mb' }))
app.use(express.urlencoded({ extended: true, limit: '50mb' }))

app.use((req: Request, res: Response, next: NextFunction) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`)
  next()
})

const apiPrefix = '/api/v1'

app.use(apiPrefix, traceRoutes)
app.use(apiPrefix, metricRoutes)
app.use(apiPrefix, topologyRoutes)
app.use(apiPrefix, alertRoutes)
app.use(apiPrefix, dataRoutes)

app.use(
  '/api/health',
  (req: Request, res: Response): void => {
    res.status(200).json({
      success: true,
      message: 'Tracing Platform API is running',
      timestamp: new Date().toISOString()
    })
  },
)

app.use((error: Error, req: Request, res: Response, next: NextFunction) => {
  console.error('Unhandled error:', error)
  res.status(500).json({
    success: false,
    error: 'Server internal error',
    message: error.message
  })
})

app.use((req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    error: 'API not found',
    path: req.path
  })
})

async function initializeServices(): Promise<void> {
  console.log('Initializing database...')
  initializeDatabase()
  
  console.log('Initializing alert engine...')
  alertEngineService.start()
  alertEngineService.createDefaultRules()
  
  console.log('Initializing data cleanup service...')
  dataCleanupService.start()
  
  console.log('Generating mock data...')
  try {
    await mockDataService.generateInitialData()
  } catch (error) {
    console.error('Error generating mock data:', error)
  }
  
  console.log('Starting real-time trace generation...')
  setInterval(async () => {
    try {
      await mockDataService.generateRealtimeTrace()
    } catch (error) {
      console.error('Error generating realtime trace:', error)
    }
  }, 2000)
}

initializeServices().catch(console.error)

export default app
