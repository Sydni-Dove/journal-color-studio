import { createProject } from "../../src/presets/products/projectFactory";
import { withCovers } from "../../src/presets/bookRecipes";
import { addDaily } from "../../src/engines/recipe/pageBuilder";
import type { ProductProject } from "../../src/types/project";
function journal(): ProductProject {
  const p = createProject("planner", {
    name: "Artwork QA Planner",
    dimensions: { sizePresetId: "8.5x11", orientation: "portrait" },
    production: { bindingType: "coil", printProfileId: "coil-generic", duplex: true, includeBleed: true },
    calendar: { startDate: "2027-01-01", endDate: "2027-03-31", weekStart: 1, sixRowMonths: true },
    recipe: { items: [], ordering: "chronological", structure: withCovers(addDaily([])) },
  } as never) as ProductProject;
  return {
    ...p,
    backgroundTheme: { style: "watercolor", assetId: "jcs-watercolor-abstract", placement: "full-page", scale: 1, opacity: 0.55, colorA: "primary", colorB: "secondary", colorC: "accent" },
    decorativeTheme: { ...p.decorativeTheme, style: "floral", assetId: "jcs-floral-corner", placement: "corners", scale: 1, opacity: 1, colorA: "primary", colorB: "secondary", colorC: "accent" },
  } as ProductProject;
}
console.log(JSON.stringify(journal()))
