// Shared by every script: chooses the local database unless --remote and --yes are both given.
import { databaseHost, openDb, type Db } from '../server/db.ts'

try { process.loadEnvFile('.env') } catch (e) { if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e }

export const args = process.argv.slice(2)
export const flag = (name: string) => args.includes(name)

export async function openTarget(): Promise<Db> {
  if (!flag('--remote')) {
    console.log(`Database: local (${process.env.SALIF_DEMO === '1' ? '.data-demo' : '.data'})`)
    return openDb()
  }
  const url = process.env.REMOTE_DATABASE_URL
  if (!url) throw new Error('--remote needs REMOTE_DATABASE_URL in .env.')
  console.log(`Database: LIVE at ${databaseHost(url)}`)
  if (!flag('--yes')) {
    console.log('Nothing done. Add --yes to write to the live database.')
    process.exit(1)
  }
  return openDb({ remote: true })
}

/** The first argument that is not a --flag. */
export const positional = () => args.find((a) => !a.startsWith('--'))
