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
      { title: '米游社 · 公测种植总攻略（参考施肥建议）', url: 'https://www.miyoushe.com/planet/article/80133043' },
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
    guides: [
      {
        id: '80133043',
        title: '种田人必存！星布谷地丰硕/奇异/梦幻果王一次讲清',
        author: '祝卿侒',
        date: '2026-12-09',
        url: 'https://www.miyoushe.com/planet/article/80133043',
        cover: 'assets/guides/guide-80133043.webp',
        tags: ['入门', '丰硕', '奇异', '梦幻果王', '施肥'],
        excerpt: '公测入门图解，概括三种变异作物的种法、问苗收获任务和三种肥料的用途。作者采用上下左右判定。',
        quote: '核心只看上下左右',
        keyPoints: [
          '同种作物相邻摆放，混种不同作物，更容易培育对应变异。',
          '问苗任务按果实数计收获，一株多果会分别计数。',
          '作者称速生促根肥缩短一天，精品提质肥用于刷变异，硕果累累肥增加单株果实数。',
        ],
      },
      {
        id: '80068370',
        title: '【公测征集】果王和花王怎么种？说下我的推荐（更新版）',
        author: '亦安1819',
        date: '2026-12-06',
        url: 'https://www.miyoushe.com/planet/article/80068370',
        cover: 'assets/guides/guide-80068370.webp',
        tags: ['丰硕', '奇异', '梦幻果王', '育种'],
        excerpt: '先用集中同种区和混种区培育变异植株，再挖起成熟的整株，移栽到同种果王培育区。',
        quote: '丰硕和奇异熟了都别直接摘',
        keyPoints: [
          '同种作物按 3×3 布局培育丰硕，混种田培育奇异。',
          '变异成熟后用铲子挖起整株，留作果王材料。',
          '果王候选区可用苗、丰硕和奇异组成 2×2，较大的 3×3 培育区会产生互相重叠的候选位置。',
        ],
      },
      {
        id: '78996205',
        title: '【星布谷地·连接测试】果王种植技巧｜教你最高效培育果王',
        author: '水濑祈Inory',
        date: '2026-10-19',
        url: 'https://www.miyoushe.com/planet/article/78996205',
        cover: 'assets/guides/guide-78996205.webp',
        tags: ['奇异', '梦幻果王', '施肥', '连接测试'],
        excerpt: '连接测试时期的布局经验，包含八邻格判定、果王分组和肥料不足时的分批施用方法。',
        quote: '周围八格（包括斜向）',
        keyPoints: [
          '成熟的丰硕和奇异可交替横排，普通同种苗放在上下两侧。',
          '作者建议一天成熟作物使用精品提质肥，两天成熟作物使用速生促根肥。',
          '速生肥不足时先施在一侧，另一侧改用提质肥或硕果累累肥，再错开下一轮。',
        ],
      },
      {
        id: '78757924',
        title: '梦幻果王种植攻略【星布谷地种植学】',
        author: '玛卡巴卡惹',
        date: '2026-10-07',
        url: 'https://www.miyoushe.com/planet/article/78757924',
        cover: 'assets/guides/guide-78757924.webp',
        tags: ['丰硕', '奇异', '梦幻果王', '布局'],
        excerpt: '用一株同种丰硕、一株奇异和普通苗组成 2×2 果王候选，并用图圈出大田排布中的候选位置。',
        quote: '每种颜色的圆代表果王可能形成位置',
        keyPoints: [
          '基础配方是同种的丰硕、奇异各一株，加两株普通苗。',
          '横向交替放两类变异株、上下补苗，可以形成多个重叠候选。',
          '候选会共用田格和材料，圈出的数量不等于彼此独立的出果次数。',
        ],
      },
      {
        id: '78520476',
        title: '【星布谷地】如何种出梦幻果王',
        author: '竹辞辞辞',
        date: '2026-09-29',
        url: 'https://www.miyoushe.com/planet/article/78520476',
        cover: 'assets/guides/guide-78520476.webp',
        tags: ['丰硕', '奇异', '梦幻果王', '布局'],
        excerpt: '配有丰硕、奇异和果王图解，展示成熟变异株的相邻与对角摆法，以及移栽保存步骤。',
        quote: '一丰硕、一奇异、两同种类新苗',
        keyPoints: [
          '3×3 同种田用来刷丰硕，混种田用来刷奇异。',
          '果王的四格可以放同种成熟丰硕、成熟奇异和两株普通新苗，成熟株也可以对角摆。',
          '变异出现后先用铲子挖起植株，凑齐同一品种后移栽。',
        ],
      },
      {
        id: '78486544',
        title: '科学施肥布局！星布谷地种植攻略！快速出梦幻果王',
        author: '蓝天白云176',
        date: '2026-09-28',
        url: 'https://www.miyoushe.com/ys/article/78486544',
        cover: 'assets/guides/guide-78486544.webp',
        tags: ['丰硕', '奇异', '梦幻果王', '施肥', '布局'],
        excerpt: '综合介绍 3×3 育种和果王排法，并分享该作者使用堆肥材料及肥料的经验。',
        quote: '推荐田地做3x3',
        keyPoints: [
          '作者推荐 3×3 田，便于播种、浇水和施肥。',
          '同种密植培育丰硕，异种混种培育奇异，同一果王配方可对角放置。',
          '堆肥材料和肥料用途属于作者经验，和精品提质肥等直接施用肥料需区分。',
        ],
      },
      {
        id: '78318788',
        title: '快来看！怎么才能种出果王和稀有花种！',
        author: '亦安1819',
        date: '2026-09-22',
        url: 'https://www.miyoushe.com/planet/article/78318788',
        cover: 'assets/guides/guide-78318788.webp',
        tags: ['丰硕', '奇异', '梦幻果王', '育种'],
        excerpt: '早期图解将丰硕、奇异的培育与果王合成分成三步，建议收获前用铲子保存变异株。',
        quote: '变异作物别直接摘，用铲子挖',
        keyPoints: [
          '先集中种植同种作物，再在混种区培育奇异植株。',
          '奇异布局建议挑成熟天数相近的作物，减少等待不同步。',
          '收齐同种成熟丰硕和奇异后，用普通苗补足果王四格。',
        ],
      },
    ],
    gameTopics: [
      {
        id: 'flower-breeding', title: '花卉杂交与自交', category: '种植与花卉', icon: '花',
        summary: '按花色、品种和品质安排亲本，留意八邻格、浇水和周边空位。',
        url: 'https://qingyanghuabendan.github.io/xbgd-wiki/p03.html',
      },
      {
        id: 'cooking', title: '烹饪、奇迹盛宴与秘制菜谱', category: '烹饪与制作', icon: '锅',
        summary: '查看厨具、菜品效果和体力恢复，也能查邻友事件中获取秘制菜谱的线索。',
        url: 'https://qingyanghuabendan.github.io/xbgd-wiki/p04.html',
      },
      {
        id: 'creatures', title: '鱼虫与海岸生物收集', category: '收集图鉴', icon: '生',
        summary: '按栖息地、地区、季节、时段和天气筛选生物，规划每天的观察路线。',
        url: 'https://qingyanghuabendan.github.io/xbgd-wiki/p05.html',
      },
      {
        id: 'plants', title: '植物、作物与采集材料', category: '种植与花卉', icon: '植',
        summary: '对照植物类别、原产星系、成熟周期和收获轮次，确认种子与材料来源。',
        url: 'https://qingyanghuabendan.github.io/xbgd-wiki/p06.html',
      },
      {
        id: 'dishes', title: '菜肴图鉴与菜谱查询', category: '烹饪与制作', icon: '食',
        summary: '按菜品分类、难度和获取方式查阅料理，准备体力恢复或任务所需食物。',
        url: 'https://qingyanghuabendan.github.io/xbgd-wiki/p07.html',
      },
      {
        id: 'luca-fruits', title: '露卡果实与星球地貌', category: '收集图鉴', icon: '果',
        summary: '按草地、河流、山崖、沙滩和天空等类别查找可改变星球景观的露卡果实。',
        url: 'https://qingyanghuabendan.github.io/xbgd-wiki/p08.html',
      },
      {
        id: 'neighbors', title: '星湾友邻与好感线索', category: '社交与装扮', icon: '友',
        summary: '浏览不同星系与活动登场的友邻，了解生日、兴趣、擅长事项和礼物偏好。',
        url: 'https://qingyanghuabendan.github.io/xbgd-wiki/p09.html',
      },
      {
        id: 'materials', title: '材料与杂物收集', category: '收集图鉴', icon: '材',
        summary: '查询木材、矿物、海岸拾取物等材料的用途和常见获取方式。',
        url: 'https://qingyanghuabendan.github.io/xbgd-wiki/p10.html',
      },
      {
        id: 'star-travel', title: '星海旅行入门', category: '探索与地图', icon: '海',
        summary: '了解星锚、星区和岛屿探索规则，并查看旅行中可能出现的特殊奖励。',
        url: 'https://qingyanghuabendan.github.io/xbgd-wiki/p40.html',
      },
      {
        id: 'tafa-map', title: '塔法 T31 区岛屿资源', category: '探索与地图', icon: '塔',
        summary: '对照 12 座小岛的地图和固定产出，规划树木、花卉、果实与采集路线。',
        url: 'https://qingyanghuabendan.github.io/xbgd-wiki/p41.html',
      },
      {
        id: 'hexia-map', title: '禾夏 H83 区岛屿资源', category: '探索与地图', icon: '禾',
        summary: '按小岛位置查常驻资源，减少旅行时反复寻找树木、花卉和果实。',
        url: 'https://qingyanghuabendan.github.io/xbgd-wiki/p42.html',
      },
      {
        id: 'muxue-map', title: '沐雪季 H84 区岛屿资源', category: '探索与地图', icon: '雪',
        summary: '查看沐雪季限定区域的 12 座小岛及其固定资源，安排季节采集。',
        url: 'https://qingyanghuabendan.github.io/xbgd-wiki/p43.html',
      },
      {
        id: 'furniture', title: '家具分类与套组', category: '社交与装扮', icon: '家',
        summary: '按家具类别和主题套组查找装饰、绿植、户外布设与功能家具。',
        url: 'https://qingyanghuabendan.github.io/xbgd-wiki/p44.html',
      },
      {
        id: 'clothing', title: '服饰分类与套装', category: '社交与装扮', icon: '衣',
        summary: '按连体装、上装、下装、袜子、鞋子和饰品整理服饰收藏。',
        url: 'https://qingyanghuabendan.github.io/xbgd-wiki/p45.html',
      },
      {
        id: 'birthdays', title: '生日互动与纪念奖励', category: '活动与奖励', icon: '庆',
        summary: '整理生日当天与友邻互动、收到礼物和邮件奖励的玩法提示。',
        url: 'https://qingyanghuabendan.github.io/xbgd-wiki/p59.html',
      },
      {
        id: 'event-calendar', title: '活动日历与版本提醒', category: '活动与奖励', icon: '历',
        summary: '按月份查看限时活动安排；实际规则和开放时间以游戏内公告为准。',
        url: 'https://qingyanghuabendan.github.io/xbgd-wiki/p77.html',
      },
    ],
  };
})();
