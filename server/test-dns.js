const dns = require('dns');

const hosts = [
  'inventory2212-inventory2212.g.aivencloud.com',
  'inventory2212-inventory2212.aivencloud.com',
  'inventory2212-inventory2212.h.aivencloud.com',
  'inventory2212-inventory2212.i.aivencloud.com'
];

hosts.forEach(host => {
  dns.lookup(host, (err, address) => {
    if (err) console.log(`${host} => ERROR: ${err.code}`);
    else console.log(`${host} => SUCCESS: ${address}`);
  });
});
