import { proxy } from '../../lib/ntpc-proxy.js';

export const onRequestGet = () => proxy('https://data.ntpc.gov.tw/api/datasets/b1464ef0-9c7c-4a6f-abf7-6bdf32847e68/csv/file', 3600);
