// Only reject explicit presentation directions. A geometric construction,
// a displacement on a number line or a change of variable can be the proof.
export const teachingFocus='正文只写已知条件、数学关系、由此产生的问题或结论。遮住动画，学生仍能理解这句话为何成立。镜头、排版、拖动、显隐和高亮留给图形层，不为过渡增加步骤。若平移、旋转或作图本身参与推理，说明它利用的条件或保持不变的量。'

export const directionHint='删去画面调度，只写题目条件及其能推出的关系。演示放在图形数据里，例如“实付占原价的 65%，剩下的 35% 是哪笔钱？”'

// Strong cues only. The reviewer handles subtler cases and genuinely visual
// questions, such as those asking about the movement of a physical object.
const staging=[
  /(?:镜头|视角)(?:切换|转到|转向|对准|拉近|拉远|移到|旋转|回到|放大|缩小|向[上下左右])/,
  /(?:拉近|拉远|切换|调整|转动|旋转|移动|推近|跟随|换个|换一个)(?:一下|当前|这个|观察)?(?:镜头|视角)/,
  /(?:向下滚动|往下滚动|继续滚动|滚动页面|拖动画面|松开鼠标|松手回到|下一帧|屏幕[左右]侧|画面[左右]侧)/,
  /(?:把|将|让|先|再|请|接着|此时|现在|^)[^，。？！；]{0,16}(?:高亮|涂亮|淡入|淡出|点亮|加亮|换成绿色|标成亮色)/,
  /(?:实付|付款|优惠|原价|省下|付的|算出的|多出|剩余|长出|标价|总数|总价|表示)[^，。？！；]{0,14}(?:[段条块]|部分|条形图|方框|色块|长条|条带)(?:先|再|整体|暂时|一起|慢慢|向|往|稍微|平|地){0,4}(?:[上下左右](?:平)?移|移到|移开|移走|挪到|挪开|拖到|拖动|放到)/,
  /(?:把|将|让|先|再)?(?:这|那|第[一二三四五六七八九])?(?:根|个|段|条)?(?:色块|条带|长条|条块|标签|图层|方框|条形图)(?:整体|暂时|一起|向|往|先|再)*(?:[上下左右]移|移至|移到|挪到|挪开|放到|拖到)/,
  /(?:移到|放到|挪到|拖到|转到)(?:画布|屏幕|画面|下一行|上一行|下方空行|上面一行|下面一行)/,
  /(?:看|沿着|顺着)(?:看|着)?(?:图中|图上|上方|下方|左边|右边)?(?:的)?(?:高亮|闪烁|变亮|发光|移动的箭头)/
]
export function hasStageDirection(text){
  const compact=String(text).normalize('NFKC').replace(/[\s\u200B-\u200D\uFEFF]/gu,'').replaceAll(',','，')
  return staging.some(pattern=>pattern.test(compact))
}
