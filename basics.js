(() => {
  'use strict';

  const groups = new Map();
  for (const { name, days, harvests } of globalThis.FarmData.crops) {
    const key = `${days}/${harvests}`;
    if (!groups.has(key)) groups.set(key, { days, harvests, names: [] });
    groups.get(key).names.push(name);
  }

  const body = document.getElementById('crop-cycles');
  body.replaceChildren();
  for (const { days, harvests, names } of groups.values()) {
    const row = body.insertRow();
    for (const value of [`${days} 天`, `${harvests} 轮`, names.join('、')]) {
      row.insertCell().textContent = value;
    }
  }
})();
