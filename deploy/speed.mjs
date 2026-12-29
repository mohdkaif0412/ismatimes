// Runs inside the website's container. See speed.sh.
import { speedReport } from '../src/lib/server/speed.ts'

console.log(await speedReport(process.argv[2]))
