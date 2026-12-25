const fs=require('node:fs')
require("esbuild").buildSync({entryPoints:["server.cjs"],platform:"node",target:"node24",bundle:true,outfile:"dist/server.cjs",legalComments:"inline"})
fs.copyFileSync("Start BriefReady.cmd","dist/Start BriefReady.cmd")
require("esbuild").buildSync({entryPoints:["mcp/main.ts"],platform:"node",target:"node20",bundle:true,outfile:"dist/mcp.cjs",legalComments:"inline"})
