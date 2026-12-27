export const onRequestGet = () => fetch('https://tcgbusfs.blob.core.windows.net/blobtcmsv/TCMSV_roadquery.xml', { cf: { cacheTtl: 60, cacheEverything: true } });
