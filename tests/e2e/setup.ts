import { resetDatabase } from '../reset-database'
import { testEnv } from '../test-env'

export default function setup() {
  resetDatabase(testEnv('ismatimes_e2e'))
}
