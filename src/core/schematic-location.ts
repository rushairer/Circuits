import { pins, type Project } from '../model.js';
import { buildNetlist, terminalKey } from './netlist.js';
import { createSchematic } from './schematic.js';

export interface SchematicNetLocation {
 id:string;
 wireIds:ReadonlySet<string>;
 terminalKeys:ReadonlySet<string>;
 partIds:ReadonlySet<string>;
}

/** Resolve the current schematic net into the real electrical equivalence
 * class, including unused but internally connected breadboard sockets.
 * N numbers are projection-local, so callers must discard the result on edits.
 * No geometry, wire color, or visual crossing participates in membership.
 */
export function schematicNetLocation(project:Project,id:string):SchematicNetLocation|null {
 const diagram=createSchematic(project);
 if(!diagram.ok)return null;
 const net=diagram.nets.find(n=>n.id===id);
 const anchor=net?.endpointKeys[0]??net?.boardContacts[0];
 if(!anchor)return null;
 const [componentId,pinId]=anchor.split('::');
 const netlist=buildNetlist(project);
 const root=netlist.netOf({componentId,pinId});
 if(root===null)return null;
 const terminalKeys=new Set<string>(),partIds=new Set<string>(),wireIds=new Set<string>();
 for(const part of project.parts)for(const pinId of Object.keys(pins[part.kind])){
   const endpoint={componentId:part.id,pinId};
   if(netlist.netOf(endpoint)!==root)continue;
   // These legacy rail aliases are not rendered as independent socket circles.
   if(part.kind==='breadboard'&&(pinId==='plus'||pinId==='minus'))continue;
   terminalKeys.add(terminalKey(endpoint));partIds.add(part.id);
 }
 for(const wire of project.wires)
   if(netlist.netOf(wire.from)===root&&netlist.netOf(wire.to)===root)wireIds.add(wire.id);
 return {id,wireIds,terminalKeys,partIds};
}
