export const onRequestGet = () => fetch('https://tcgbusfs.blob.core.windows.net/blobtcmsv/TCMSV_allavailable.json', { cf: { cacheTtl: 60, cacheEverything: true } });
