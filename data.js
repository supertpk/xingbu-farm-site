(() => {
  'use strict';

  const oneDay = ['小麦', '水稻', '辣椒', '大蒜', '火龙果'];
  const twoDays = ['番茄', '百香果', '甜瓜', '土豆', '菠萝', '卷心菜', '玉米', '草莓', '黄瓜', '胡萝卜', '茄子', '蓝莓'];
  const aliases = { 辣椒: ['红辣椒'], 番茄: ['西红柿'], 菠萝: ['凤梨'], 土豆: ['马铃薯'], 卷心菜: ['包菜'] };

  globalThis.FarmData = {
    crops: [...oneDay, ...twoDays].map((name) => ({
      name,
      aliases: aliases[name] || [],
      days: oneDay.includes(name) ? 1 : 2,
      harvests: oneDay.includes(name) ? 1 : 3,
    })),
    fertilizers: [
      {
        name: '硕果累累肥', icon: '果', tone: 'yield',
        effect: '提高单株多结果的机会。丰硕和果王各收一颗。',
        advice: '想冲收获数量或问苗等级时，优先给当天能成熟的普通苗。也可撒在打算直接收果的混种区。',
      },
      {
        name: '精品提质肥', icon: '星', tone: 'quality',
        effect: '提高品质分。公测玩家攻略推荐用于刷丰硕、奇异和果王，具体变异加成仍缺少可核实的数值。',
        advice: '优先施给一天成熟的果王候选苗。缺丰硕或奇异植株时，也可以施在培育对应植株的区域。每天浇水。',
      },
      {
        name: '速生促根肥', icon: '芽', tone: 'speed',
        effect: '提前一天成熟，适合两天成熟的作物。一日作物已经达到最短生长期。',
        advice: '放好同种丰硕和奇异后，优先给两天成熟的果王候选苗。肥不够时，可先给成熟株一侧的苗施速生肥，另一侧留作下一轮，或按需要施精品提质肥、硕果累累肥。',
      },
    ],
    sources: [
      { title: '游戏内生活指南截图 · 丰硕、奇异、梦幻果王' },
      { title: '米游社 · 公测种植总攻略（四向判定、三种肥料）', url: 'https://www.miyoushe.com/planet/article/80133043' },
      { title: '米游社 · 公测果王和花王种法（育种与移栽示意）', url: 'https://www.miyoushe.com/planet/article/80068370' },
      { title: '米游社 · 连接测试果王技巧（八向判定、错峰施肥）', url: 'https://www.miyoushe.com/planet/article/78996205' },
      { title: '米游社 · 星布谷地种植学（果王拼法）', url: 'https://www.miyoushe.com/planet/article/78757924' },
      { title: '米游社 · 如何种出梦幻果王（斜放、交替排布、问苗解锁图）', url: 'https://www.miyoushe.com/planet/article/78520476' },
      { title: '米游社 · 种植与施肥布局（邻株相对计分示例）', url: 'https://www.miyoushe.com/planet/article/78486544' },
      { title: '米游社 · 如何种出果王和稀有花种（旧版布局图解）', url: 'https://www.miyoushe.com/planet/article/78318788' },
      { title: '客户端配置镜像 · 作物生长与收获轮次', url: 'https://github.com/devilr33f/CozyGameData/blob/d48750ddc4ca6590b1c0c83c4035865b2865247b/ExcelBinOutput/BCropPlantCfg.json' },
      { title: '星布谷地客户端资料镜像 · 图鉴对成熟天数的读取方式', url: 'https://github.com/Eleiyas/HYG-Data/blob/HEAD/Assets/MoleRes/Rel/SRes/MiHoYoBinData/Lua/UI/Codex/Module/CodexPlantViewStrategy.lua#L349' },
      { title: '客户端配置镜像 · 丰硕、奇异与果王权重条件', url: 'https://github.com/devilr33f/CozyGameData/blob/d48750ddc4ca6590b1c0c83c4035865b2865247b/ExcelBinOutput/BCropGradeCfg.json' },
      { title: '客户端界面文字 · 稻草人值守上限 30 格', url: 'https://github.com/Eleiyas/HYG-Data/blob/HEAD/Assets/MoleRes/Rel/SRes/MiHoYoBinData/Data/TextMap/zh-CN/KM_UIStaticTextMap.json' },
      { title: 'MaaPetit · 肥料效果资料整理', url: 'https://github.com/architect9331/MaaPetit/blob/main/client/src/utils/cropPlanting.ts#L115' },
    ],
  };
})();
