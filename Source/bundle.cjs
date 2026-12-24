const fs=require('node:fs')
require("esbuild").buildSync({entryPoints:["server.cjs"],platform:"node",target:"node24",bundle:true,outfile:"dist/server.cjs",legalComments:"inline"})
fs.copyFileSync("Start BriefReady.cmd","dist/Start BriefReady.cmd")
