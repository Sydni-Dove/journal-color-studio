import {PALETTES, arrangementsOf} from '../src/presets/themes/palettes';
console.log(JSON.stringify(PALETTES.map(p=>({id:p.id,name:p.label,count:arrangementsOf(p.colors).length,white:arrangementsOf(p.colors,'#FFFFFF').length}))));
