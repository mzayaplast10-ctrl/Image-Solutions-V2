import { hexToRgb, type RgbColor } from './colorDesignEngine.ts';

export type StandardCatalogId = 'css' | 'ral' | 'design';

export interface StandardColorEntry {
  catalog: StandardCatalogId;
  code: string;
  name: string;
  hex: string;
}

export interface StandardColorMatch extends StandardColorEntry {
  distance: number;
  matchPercent: number; // 0..100
}

/** Selected authentic RAL Classic industrial standard colors */
export const RAL_CLASSIC_COLORS: StandardColorEntry[] = [
  { catalog: 'ral', code: 'RAL 1003', name: 'Signal Yellow', hex: '#F9A800' },
  { catalog: 'ral', code: 'RAL 1015', name: 'Light Ivory', hex: '#E6D2B5' },
  { catalog: 'ral', code: 'RAL 1021', name: 'Rape Yellow', hex: '#EEC900' },
  { catalog: 'ral', code: 'RAL 1023', name: 'Traffic Yellow', hex: '#F7B500' },
  { catalog: 'ral', code: 'RAL 2004', name: 'Pure Orange', hex: '#E25303' },
  { catalog: 'ral', code: 'RAL 2009', name: 'Traffic Orange', hex: '#DE5307' },
  { catalog: 'ral', code: 'RAL 2010', name: 'Signal Orange', hex: '#D05D28' },
  { catalog: 'ral', code: 'RAL 3000', name: 'Flame Red', hex: '#A72920' },
  { catalog: 'ral', code: 'RAL 3003', name: 'Ruby Red', hex: '#861A22' },
  { catalog: 'ral', code: 'RAL 3005', name: 'Wine Red', hex: '#59191F' },
  { catalog: 'ral', code: 'RAL 3020', name: 'Traffic Red', hex: '#BB1E10' },
  { catalog: 'ral', code: 'RAL 3028', name: 'Pure Red', hex: '#CB3234' },
  { catalog: 'ral', code: 'RAL 4001', name: 'Red Lilac', hex: '#816183' },
  { catalog: 'ral', code: 'RAL 4004', name: 'Claret Violet', hex: '#622640' },
  { catalog: 'ral', code: 'RAL 4006', name: 'Traffic Purple', hex: '#903373' },
  { catalog: 'ral', code: 'RAL 4008', name: 'Signal Violet', hex: '#85467B' },
  { catalog: 'ral', code: 'RAL 5002', name: 'Ultramarine Blue', hex: '#20214F' },
  { catalog: 'ral', code: 'RAL 5003', name: 'Sapphire Blue', hex: '#1F3438' },
  { catalog: 'ral', code: 'RAL 5005', name: 'Signal Blue', hex: '#154889' },
  { catalog: 'ral', code: 'RAL 5010', name: 'Gentian Blue', hex: '#0E4C86' },
  { catalog: 'ral', code: 'RAL 5012', name: 'Light Blue', hex: '#0089B6' },
  { catalog: 'ral', code: 'RAL 5015', name: 'Sky Blue', hex: '#007CB0' },
  { catalog: 'ral', code: 'RAL 5018', name: 'Turquoise Blue', hex: '#048B8E' },
  { catalog: 'ral', code: 'RAL 5021', name: 'Water Blue', hex: '#007577' },
  { catalog: 'ral', code: 'RAL 6005', name: 'Moss Green', hex: '#114232' },
  { catalog: 'ral', code: 'RAL 6018', name: 'Yellow Green', hex: '#61993B' },
  { catalog: 'ral', code: 'RAL 6024', name: 'Traffic Green', hex: '#008754' },
  { catalog: 'ral', code: 'RAL 6029', name: 'Mint Green', hex: '#006F3D' },
  { catalog: 'ral', code: 'RAL 7016', name: 'Anthracite Grey', hex: '#383E42' },
  { catalog: 'ral', code: 'RAL 7024', name: 'Graphite Grey', hex: '#474A50' },
  { catalog: 'ral', code: 'RAL 7035', name: 'Light Grey', hex: '#CBD0CC' },
  { catalog: 'ral', code: 'RAL 7040', name: 'Window Grey', hex: '#989EA1' },
  { catalog: 'ral', code: 'RAL 8017', name: 'Chocolate Brown', hex: '#442F29' },
  { catalog: 'ral', code: 'RAL 9001', name: 'Cream', hex: '#EFECE2' },
  { catalog: 'ral', code: 'RAL 9005', name: 'Jet Black', hex: '#0E0E10' },
  { catalog: 'ral', code: 'RAL 9010', name: 'Pure White', hex: '#F1EFEA' },
];

/** Editorial & Brand Design Reference Palette (inspired by Pantone/print classics) */
export const DESIGN_STANDARD_COLORS: StandardColorEntry[] = [
  { catalog: 'design', code: 'P-19-4052', name: 'Classic Blue', hex: '#0F4C81' },
  { catalog: 'design', code: 'P-18-1750', name: 'Viva Magenta', hex: '#BB2649' },
  { catalog: 'design', code: 'P-13-1023', name: 'Peach Fuzz', hex: '#FFBE98' },
  { catalog: 'design', code: 'P-17-3938', name: 'Very Peri', hex: '#6667AB' },
  { catalog: 'design', code: 'P-16-1546', name: 'Living Coral', hex: '#FF6F61' },
  { catalog: 'design', code: 'P-18-3838', name: 'Ultra Violet', hex: '#5F4B8B' },
  { catalog: 'design', code: 'P-15-0343', name: 'Greenery', hex: '#88B04B' },
  { catalog: 'design', code: 'P-17-5641', name: 'Emerald', hex: '#009B77' },
  { catalog: 'design', code: 'P-18-1438', name: 'Marsala', hex: '#955251' },
  { catalog: 'design', code: 'P-18-3224', name: 'Radiant Orchid', hex: '#B565A7' },
  { catalog: 'design', code: 'P-17-1463', name: 'Tangerine Tango', hex: '#DD4124' },
  { catalog: 'design', code: 'P-18-2120', name: 'Honeysuckle', hex: '#D65076' },
  { catalog: 'design', code: 'P-15-5519', name: 'Turquoise', hex: '#45B8AC' },
  { catalog: 'design', code: 'P-14-4313', name: 'Cerulean', hex: '#9BB7D4' },
  { catalog: 'design', code: 'P-17-1230', name: 'Mocha Mousse', hex: '#A47864' },
  { catalog: 'design', code: 'P-13-0647', name: 'Illuminating', hex: '#F5DF4D' },
  { catalog: 'design', code: 'P-17-5104', name: 'Ultimate Gray', hex: '#939597' },
  { catalog: 'design', code: 'P-15-3919', name: 'Serenity', hex: '#92A8D1' },
  { catalog: 'design', code: 'P-13-1520', name: 'Rose Quartz', hex: '#F7CAC9' },
  { catalog: 'design', code: 'P-14-4811', name: 'Aqua Sky', hex: '#7FCDCD' },
  { catalog: 'design', code: 'P-18-1547', name: 'Fiery Red', hex: '#D01C1F' },
  { catalog: 'design', code: 'P-19-3952', name: 'Surf the Web', hex: '#203C7F' },
  { catalog: 'design', code: 'P-16-4529', name: 'Cyan Blue', hex: '#0098C3' },
  { catalog: 'design', code: 'P-14-0852', name: 'Daffodil', hex: '#FDC04E' },
  { catalog: 'design', code: 'P-19-1664', name: 'True Red', hex: '#BF1932' },
  { catalog: 'design', code: 'P-17-4123', name: 'Bluebell', hex: '#5A78A0' },
  { catalog: 'design', code: 'P-18-3949', name: 'Royal Purple', hex: '#634A8C' },
  { catalog: 'design', code: 'P-19-4024', name: 'Dress Blues', hex: '#2C3A57' },
];

/** Complete core set of 104 popular W3C CSS Named Colors */
export const CSS_NAMED_COLORS: StandardColorEntry[] = [
  ['AliceBlue', '#F0F8FF'], ['AntiqueWhite', '#FAEBD7'], ['Aqua', '#00FFFF'], ['Aquamarine', '#7FFFD4'],
  ['Azure', '#F0FFFF'], ['Beige', '#F5F5DC'], ['Bisque', '#FFE4C4'], ['Black', '#000000'],
  ['Blue', '#0000FF'], ['BlueViolet', '#8A2BE2'], ['Brown', '#A52A2A'], ['BurlyWood', '#DEB887'],
  ['CadetBlue', '#5F9EA0'], ['Chartreuse', '#7FFF00'], ['Chocolate', '#D2691E'], ['Coral', '#FF7F50'],
  ['CornflowerBlue', '#6495ED'], ['Crimson', '#DC143C'], ['Cyan', '#00FFFF'], ['DarkBlue', '#00008B'],
  ['DarkCyan', '#008B8B'], ['DarkGoldenRod', '#B8860B'], ['DarkGray', '#A9A9A9'], ['DarkGreen', '#006400'],
  ['DarkMagenta', '#8B008B'], ['DarkOliveGreen', '#556B2F'], ['DarkOrange', '#FF8C00'], ['DarkOrchid', '#9932CC'],
  ['DarkRed', '#8B0000'], ['DarkSalmon', '#E9967A'], ['DarkSeaGreen', '#8FBC8F'], ['DarkSlateBlue', '#483D8B'],
  ['DarkSlateGray', '#2F4F4F'], ['DarkTurquoise', '#00CED1'], ['DarkViolet', '#9400D3'], ['DeepPink', '#FF1493'],
  ['DeepSkyBlue', '#00BFFF'], ['DimGray', '#696969'], ['DodgerBlue', '#1E90FF'], ['FireBrick', '#B22222'],
  ['ForestGreen', '#228B22'], ['Fuchsia', '#FF00FF'], ['Gainsboro', '#DCDCDC'], ['Gold', '#FFD700'],
  ['GoldenRod', '#DAA520'], ['Gray', '#808080'], ['Green', '#008000'], ['GreenYellow', '#ADFF2F'],
  ['HotPink', '#FF69B4'], ['IndianRed', '#CD5C5C'], ['Indigo', '#4B0082'], ['Ivory', '#FFFFF0'],
  ['Khaki', '#F0E68C'], ['Lavender', '#E6E6FA'], ['LawnGreen', '#7CFC00'], ['LemonChiffon', '#FFFACD'],
  ['LightBlue', '#ADD8E6'], ['LightCoral', '#F08080'], ['LightCyan', '#E0FFFF'], ['LightGray', '#D3D3D3'],
  ['LightGreen', '#90EE90'], ['LightPink', '#FFB6C1'], ['LightSalmon', '#FFA07A'], ['LightSeaGreen', '#20B2AA'],
  ['LightSkyBlue', '#87CEFA'], ['LightSlateGray', '#778899'], ['Lime', '#00FF00'], ['LimeGreen', '#32CD32'],
  ['Linen', '#FAF0E6'], ['Magenta', '#FF00FF'], ['Maroon', '#800000'], ['MediumAquaMarine', '#66CDAA'],
  ['MediumBlue', '#0000CD'], ['MediumOrchid', '#BA55D3'], ['MediumPurple', '#9370DB'], ['MediumSeaGreen', '#3CB371'],
  ['MediumSlateBlue', '#7B68EE'], ['MediumTurquoise', '#48D1CC'], ['MidnightBlue', '#191970'], ['MintCream', '#F5FFFA'],
  ['MistyRose', '#FFE4E1'], ['Navy', '#000080'], ['Olive', '#808000'], ['Orange', '#FFA500'],
  ['OrangeRed', '#FF4500'], ['Orchid', '#DA70D6'], ['PaleGreen', '#98FB98'], ['PaleTurquoise', '#AFEEEE'],
  ['PaleVioletRed', '#DB7093'], ['PeachPuff', '#FFDAB9'], ['Peru', '#CD853F'], ['Pink', '#FFC0CB'],
  ['Plum', '#DDA0DD'], ['PowderBlue', '#B0E0E6'], ['Purple', '#800080'], ['RebeccaPurple', '#663399'],
  ['Red', '#FF0000'], ['RosyBrown', '#BC8F8F'], ['RoyalBlue', '#4169E1'], ['SaddleBrown', '#8B4513'],
  ['Salmon', '#FA8072'], ['SandyBrown', '#F4A460'], ['SeaGreen', '#2E8B57'], ['Sienna', '#A0522D'],
  ['Silver', '#C0C0C0'], ['SkyBlue', '#87CEEB'], ['SlateBlue', '#6A5ACD'], ['SlateGray', '#708090'],
  ['SpringGreen', '#00FF7F'], ['SteelBlue', '#4682B4'], ['Tan', '#D2B48C'], ['Teal', '#008080'],
  ['Thistle', '#D8BFD8'], ['Tomato', '#FF6347'], ['Turquoise', '#40E0D0'], ['Violet', '#EE82EE'],
  ['Wheat', '#F5DEB3'], ['White', '#FFFFFF'], ['Yellow', '#FFFF00'], ['YellowGreen', '#9ACD32'],
].map(([name, hex]) => ({
  catalog: 'css' as const,
  code: 'CSS',
  name,
  hex,
}));

function redmeanDistance(a: RgbColor, b: RgbColor): number {
  const rMean = (a.r + b.r) / 2;
  const dr = a.r - b.r;
  const dg = a.g - b.g;
  const db = a.b - b.b;
  return Math.sqrt(
    (2 + rMean / 256) * dr * dr +
      4 * dg * dg +
      (2 + (255 - rMean) / 256) * db * db
  );
}

/** Max approximate redmean distance between pure black (#000) and white (#FFF) is ~765 */
function distanceToPercent(distance: number): number {
  return Math.max(0, Math.min(100, Number(((1 - distance / 765) * 100).toFixed(1))));
}

export function findClosestMatches(
  targetRgb: RgbColor,
  catalog: StandardCatalogId | 'all',
  limit = 4
): StandardColorMatch[] {
  const pool =
    catalog === 'css'
      ? CSS_NAMED_COLORS
      : catalog === 'ral'
      ? RAL_CLASSIC_COLORS
      : catalog === 'design'
      ? DESIGN_STANDARD_COLORS
      : [...CSS_NAMED_COLORS, ...RAL_CLASSIC_COLORS, ...DESIGN_STANDARD_COLORS];

  return pool
    .map((entry) => {
      const rgb = hexToRgb(entry.hex) ?? { r: 0, g: 0, b: 0 };
      const distance = redmeanDistance(targetRgb, rgb);
      return {
        ...entry,
        distance,
        matchPercent: distanceToPercent(distance),
      };
    })
    .sort((a, b) => a.distance - b.distance)
    .slice(0, limit);
}
