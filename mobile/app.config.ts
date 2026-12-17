/// <reference types="node" />
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import type { ConfigContext, ExpoConfig } from 'expo/config'

export default ({ config }: ConfigContext): ExpoConfig => {
  const { name, slug } = config
  if (!name || !slug) throw new Error('Set name and slug in app.json.')
  const localFile = './google-services.json'
  const googleServicesFile = process.env.GOOGLE_SERVICES_JSON ||
    (existsSync(join(__dirname, localFile)) ? localFile : undefined)

  if (process.env.EAS_BUILD_PLATFORM === 'android' &&
      process.env.EAS_BUILD_PROFILE === 'development' && !googleServicesFile) {
    throw new Error('Set GOOGLE_SERVICES_JSON in the EAS development environment.')
  }

  return { ...config, name, slug, android: { ...config.android, googleServicesFile } }
}
