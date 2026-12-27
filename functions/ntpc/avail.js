import { proxy } from '../../lib/ntpc-proxy.js';

export const onRequestGet = () => proxy('https://data.ntpc.gov.tw/api/datasets/e09b35a5-a738-48cc-b0f5-570b67ad9c78/csv/file', 60);
