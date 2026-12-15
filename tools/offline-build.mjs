// Generate a portable, self-contained page from the actual game entry point.
import {build} from 'esbuild';
import {readFileSync,writeFileSync} from 'node:fs';
const pack=async entry=> (await build({entryPoints:[entry],bundle:true,format:'iife',target:'es2022',minify:true,write:false,loader:{'.woff':'dataurl'},legalComments:'inline'})).outputFiles[0].text;
const css=await pack('src/parasail/flight.css');
const js=await pack('src/main.js');
const page=readFileSync('index.html','utf8')
  .replace('<link rel="stylesheet" href="./src/parasail/flight.css">',()=>'<style>'+css+'</style>')
  .replace('<script type="module" src="./src/main.js"></script>',()=>'<script>'+js.replaceAll(/<\/script/gi,'<\\/script')+'</script>');
if(page.includes('src="./src/')||page.includes('href="./src/'))throw Error('Unresolved source');
writeFileSync(process.argv[2]||'TheOpenAbove.html',page);
