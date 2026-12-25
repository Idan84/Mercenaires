const fs=require('fs'),sharp=require('sharp'),{fichiers}=require('./raccords.js')
;(async()=>{
let images=await Promise.all(fichiers.map(async f=>'data:image/webp;base64,'+(await sharp(f).webp({quality:90}).toBuffer()).toString('base64')))
fs.writeFileSync('Plateau.html',fs.readFileSync('modele.html','utf8').replace('/*CORE*/',()=>fs.readFileSync('raccords.js','utf8')).replace('/*IMAGES*/',()=>JSON.stringify(images)))})()
