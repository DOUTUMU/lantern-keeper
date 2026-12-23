const fs=require('fs');let h=fs.readFileSync('shell.html','utf8');
for(const[k,f]of[['/*WORDS*/','words.js'],['/*RULES*/','rules.js'],['/*GAME*/','game.js']])h=h.replace(k,()=>fs.readFileSync(f,'utf8').trim());
fs.mkdirSync('dist',{recursive:true});fs.writeFileSync('dist/index.html',h);console.log(h.length);
