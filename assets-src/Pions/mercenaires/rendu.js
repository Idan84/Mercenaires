function paint(buf,metal,level,qty){
const ctx=buf.getContext('2d',{willReadFrequently:true})
ctx.clearRect(0,0,1040,1760)
if(level>1)ctx.drawImage(images['niveau-'+level],0,160)
ctx.drawImage(images.cadre,0,160)
ctx.save();ctx.shadowColor='rgba(0,0,0,.7)';ctx.shadowBlur=9;ctx.shadowOffsetY=4
for(let k=0;k<qty;k++)ctx.drawImage(images.disque,520-96+203*(k-(qty-1)/2),87,192,206)
ctx.restore()
const im=ctx.getImageData(0,0,1040,1760), p=im.data,lut=maps[metal]
for(let i=0;i<p.length;i+=4){if(!p[i+3])continue
const j=p[i]*4
p[i]=lut[j];p[i+1]=lut[j+1];p[i+2]=lut[j+2]}
ctx.putImageData(im,0,0)
if(images.avatar){
ctx.save()
ctx.translate(520,932)
ctx.beginPath()
for(let [x,y] of [[-320,-620],[320,-620],[369,-571],[369,571],[320,620],[-320,620],[-369,571],[-369,-571]])ctx.lineTo(x,y)
ctx.closePath();ctx.clip()
ctx.fillStyle='#151315';ctx.fillRect(-369,-620,738,1240)
let a=images.avatar,sc=Math.min(738/a.width,1240/Math.cos(19*Math.PI/180)/a.height)
ctx.scale(sc,sc*Math.cos(19*Math.PI/180))
ctx.drawImage(a,-a.width/2,-a.height/2)
ctx.restore()
}
return buf}
