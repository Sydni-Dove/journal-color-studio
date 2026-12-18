import { getArtworkFile } from "../../engines/artwork/store";
import type { ProductProject } from "../../types/project";

export async function saveAgentBundle(project: ProductProject) {
  const files = [];
  for (const asset of project.artwork?.assets ?? []) {
    const blob = await getArtworkFile(asset.id);
    if (!blob) throw new Error("Missing artwork: " + asset.name);
    const data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("Cannot read " + asset.name));
      reader.readAsDataURL(blob);
    });
    files.push({ id: asset.id, name: asset.name, data });
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([JSON.stringify({ ...project, _agentFiles: files })], { type: "application/json" }));
  link.download = project.name + "-private.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}
