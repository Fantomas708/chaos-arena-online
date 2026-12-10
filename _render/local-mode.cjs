'use strict';
const os=require('node:os');
function normalizeMode(value){return ['solo','classroom','internet'].includes(value)?value:'internet';}
function ip4(value){const v=String(value||'').replace(/^::ffff:/i,'');return /^(?:\d{1,3}\.){3}\d{1,3}$/.test(v)&&v.split('.').every(x=>Number(x)<=255)?v:null;}
function loopback(value){const v=ip4(value);return value==='::1'||!!v&&v.split('.')[0]==='127';}
function localAddress(value){if(loopback(value))return true;const v=ip4(value);if(!v)return false;const [a,b]=v.split('.').map(Number);return a===10||a===192&&b===168||a===172&&b>=16&&b<=31||a===169&&b===254;}
function mayConnect(mode,remote){return mode==='internet'||(mode==='solo'?loopback(remote):localAddress(remote));}
function networkInterfaces(){
 try{return os.networkInterfaces();}
 catch{return {};}
}
function lanLinks(port,interfaces=networkInterfaces()){const links=[];for(const [name,list] of Object.entries(interfaces))for(const i of list||[]){if((i.family==='IPv4'||i.family===4)&&!i.internal&&localAddress(i.address)&&!loopback(i.address))links.push({name,url:`http://${i.address}:${port}`});}return [...new Map(links.map(x=>[x.url,x])).values()];}
module.exports={normalizeMode,loopback,localAddress,mayConnect,lanLinks};
