declare module "*.md?raw" {
  const text: string;
  export default text;
}
declare module "prismjs/components/*";
declare module "virtual:solune/themes" {
  const css: Record<string, string>;
  export default css;
}
declare module "virtual:solune/theme/*" {
  const css: string;
  export default css;
}
declare module "virtual:solune/theme-loaders" {
  const load: Record<string, () => Promise<string>>;
  export default load;
}
