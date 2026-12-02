import {readLandXML} from './landxml.js';
export function extension(name){return name.split('.').pop().toLowerCase()}
export async function readModel(file,readIfc){switch(extension(file.name)){case 'ifc':return {map:await readIfc(file),warnings:[]};case 'xml':return readLandXML(file);default:throw Error('Objektadapter er ikke tilgjengelig for '+extension(file.name).toUpperCase())}}
export async function compareBinary(a,b){const hash=async f=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await f.arrayBuffer())),x=>x.toString(16).padStart(2,'0')).join('');const [oldHash,newHash]=await Promise.all([hash(a),hash(b)]);return {equal:oldHash===newHash,oldHash,newHash,oldSize:a.size,newSize:b.size}}
