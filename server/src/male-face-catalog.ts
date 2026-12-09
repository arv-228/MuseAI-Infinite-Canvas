// 男性脸型 library catalog — the user's own AI hairstyle library
// (ai-fa-xing-ku space / ~/workspace/github-repos/ai-hairstyle-library),
// integrated 2026-12-08 at the user's request under the display name
// 男性脸型. Snapshot of that library's index.html CATALOG (784 entries,
// 18 categories): m = the card id the user uses (m + first source photo
// stem), title/category/tags/prompt verbatim from the catalog record.
// Entry ORDER is load-bearing: it matches the sorted order of the
// library's front-facing portrait files on disk, so the privileged
// reader fetches entry i's portrait by index and no source file name
// ever reaches user-facing text (user rule: m 编号 + 中文标题 only).
// The portraits themselves are NOT bundled here — importMaleFaceLibrary
// copies each one into this artifact's own blob storage.

export interface MaleFaceCatalogEntry {
  m: string;
  title: string;
  category: string;
  tags: string[];
  prompt: string;
}

export const MALE_FACE_CATALOG: MaleFaceCatalogEntry[] = [
 {
  "m": "m0001",
  "title": "金发中长直发中分发型",
  "category": "中长发",
  "tags": [
   "Blonde",
   "Classic",
   "Fine",
   "Oval Face Shape",
   "Scissor Cut",
   "Medium",
   "Straight",
   "Thinning"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight light-brown hair with a centre part, falling past the ears down to jaw level, natural and relaxed. Tags: Blonde, Classic, Fine, Oval Face Shape, Scissor Cut, Medium, Straight, Thinning. Front-facing portrait on a light grey background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0003",
  "title": "棕发长卷后梳浓密发型",
  "category": "长发",
  "tags": [
   "Brown",
   "Curly",
   "Long",
   "Oval Face Shape",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: long curly brown hair, brushed back off the face, thick and dense. Tags: Brown, Curly, Long, Oval Face Shape, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0005",
  "title": "短卷渐变收尾纹理发型",
  "category": "短发",
  "tags": [
   "Curly",
   "Oval Face Shape",
   "Short",
   "taper",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: short curly hair, with a tapered finish, with light texture. Tags: Curly, Oval Face Shape, Short, taper, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0006",
  "title": "中长微卷侧分渐变收尾纹理发型",
  "category": "中长发",
  "tags": [
   "Diamond Face Shape",
   "Medium",
   "Scissor Cut",
   "Side Part",
   "taper",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length wavy hair, with a side part, with a tapered finish, with a scissor-cut finish, with light texture. Tags: Diamond Face Shape, Medium, Scissor Cut, Side Part, taper, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1219",
  "title": "黑发短卷长鬓角纹理发型",
  "category": "短发",
  "tags": [
   "Black",
   "Curly",
   "Oval Face Shape",
   "Short",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: short curly black hair, with long sideburns, with light texture. Tags: Black, Curly, Oval Face Shape, Short, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0008",
  "title": "棕发短卷纹理浓密发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Curly",
   "Oval Face Shape",
   "Texture",
   "Thick",
   "Short"
  ],
  "prompt": "Men's hairstyle reference: short dark-brown curly crop with tight short curls on top and short sides, compact and neat, with no afro volume. Tags: Brown, Curly, Oval Face Shape, Texture, Thick, Short. Front-facing portrait on a light grey background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0010",
  "title": "黑发长微卷纹理发型",
  "category": "长发",
  "tags": [
   "Black",
   "Long",
   "Rectangle Face Shape",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: long wavy black hair, with light texture. Tags: Black, Long, Rectangle Face Shape, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0011",
  "title": "棕发长微卷复古发型",
  "category": "长发",
  "tags": [
   "90s Throwback",
   "Brown",
   "Long",
   "Rectangle Face Shape",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: long wavy brown hair, a 90s throwback style. Tags: 90s Throwback, Brown, Long, Rectangle Face Shape, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0012",
  "title": "染发直蓬巴杜飞机头中渐变发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Dyed",
   "Fade",
   "Pompadour",
   "Quiff",
   "Round Face Shape",
   "Straight",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: straight dyed hair, swept up into a pompadour, brushed up into a quiff, with a mid fade, with light texture, thick and dense. Tags: Dyed, Fade, Pompadour, Quiff, Round Face Shape, Straight, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0014",
  "title": "金发短寸头漂染发型",
  "category": "短发",
  "tags": [
   "Blonde",
   "Buzz Cut",
   "Dyed",
   "Oval Face Shape",
   "Short"
  ],
  "prompt": "Men's hairstyle reference: short dyed blond hair, cut very short all over. Tags: Blonde, Buzz Cut, Dyed, Oval Face Shape, Short. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0016",
  "title": "棕发直平头高渐变经典发型",
  "category": "Fade 渐变",
  "tags": [
   "Brown",
   "Classic",
   "Fade",
   "Normal",
   "Oval Face Shape",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: straight brown hair, in a short crew cut, with a high fade, a classic style. Tags: Brown, Classic, Fade, Normal, Oval Face Shape, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0018",
  "title": "寸头莫西干",
  "category": "寸头 Buzz Cut",
  "tags": [
   "Buzz Cut",
   "Mohawk",
   "Oval Face Shape"
  ],
  "prompt": "Men's hairstyle reference: a mohawk, cut very short all over. Tags: Buzz Cut, Mohawk, Oval Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0019",
  "title": "金发短直侧分平头高渐变细软发型",
  "category": "短发",
  "tags": [
   "crop",
   "Fade",
   "Fine",
   "Round Face Shape",
   "Short",
   "Skin Fade",
   "Straight",
   "Blonde",
   "Side Part"
  ],
  "prompt": "Men's hairstyle reference: blond short crew cut with the top swept neatly to one side, no fringe, the natural hairline fully visible, and short tapered sides. Tags: crop, Fade, Fine, Round Face Shape, Short, Skin Fade, Straight, Blonde, Side Part. Front-facing portrait on a light grey background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0020",
  "title": "黑发非洲卷平顶渐变纹理发型",
  "category": "Afro 非洲卷",
  "tags": [
   "Afro",
   "Black",
   "Curly",
   "Flat Top",
   "Rectangle Face Shape",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: curly black hair, in a full afro shape, with a flat-top shape, with a fade, with light texture, thick and dense. Tags: Afro, Black, Curly, Flat Top, Rectangle Face Shape, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1220",
  "title": "寸头贴皮渐变经典发型",
  "category": "寸头 Buzz Cut",
  "tags": [
   "Buzz Cut",
   "Classic",
   "Fade",
   "Fine",
   "Oval Face Shape",
   "Skin Fade"
  ],
  "prompt": "Men's hairstyle reference: a very short buzz cut, with a skin fade, fine and soft, a classic style. Tags: Buzz Cut, Classic, Fade, Fine, Oval Face Shape, Skin Fade. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0023",
  "title": "染发短卷渐变收尾经典浓密发型",
  "category": "短发",
  "tags": [
   "Classic",
   "Curly",
   "Dyed",
   "Oval Face Shape",
   "Short",
   "taper",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: short curly dyed hair, with a tapered finish, thick and dense, a classic style. Tags: Classic, Curly, Dyed, Oval Face Shape, Short, taper, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0024",
  "title": "中长非洲卷扭辫纹理发型",
  "category": "中长发",
  "tags": [
   "Afro",
   "Medium",
   "Oval Face Shape",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: medium-length hair, in a full afro shape, in two-strand twists, with light texture. Tags: Afro, Medium, Oval Face Shape, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0025",
  "title": "灰发中长直后梳经典细软发型",
  "category": "中长发",
  "tags": [
   "Classic",
   "Fine",
   "Grey",
   "Medium",
   "Oval Face Shape",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight grey hair, brushed back off the face, fine and soft, a classic style. Tags: Classic, Fine, Grey, Medium, Oval Face Shape, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0027",
  "title": "染发短微卷刘海纹理剪裁发型",
  "category": "短发",
  "tags": [
   "Dyed",
   "Fringe",
   "Round Face Shape",
   "Scissor Cut",
   "Short",
   "Straight",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: short dark-brown hair with subtle reddish highlights and a slight wave, a fringe falling forward over the forehead, textured scissor cut. Tags: Dyed, Fringe, Round Face Shape, Scissor Cut, Short, Straight, Texture, Wavy. Front-facing portrait on a light grey background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0028",
  "title": "金发直飞机头侧分发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Blonde",
   "Fine",
   "Oval Face Shape",
   "Quiff",
   "Side Part",
   "Straight",
   "Texture",
   "Thin"
  ],
  "prompt": "Men's hairstyle reference: straight blond hair, brushed up into a quiff, with a side part, fine and soft, with light texture. Tags: Blonde, Fine, Oval Face Shape, Quiff, Side Part, Straight, Texture, Thin. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0030",
  "title": "金发短直飞机头剪裁细软发型",
  "category": "短发",
  "tags": [
   "Blonde",
   "Fine",
   "Oval Face Shape",
   "Quiff",
   "Scissor Cut",
   "Short",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: short straight blond hair, brushed up into a quiff, with a scissor-cut finish, fine and soft. Tags: Blonde, Fine, Oval Face Shape, Quiff, Scissor Cut, Short, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0031",
  "title": "棕发中长卷发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Curly",
   "Fringe",
   "Medium",
   "Oval Face Shape",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length curly brown hair, with a fringe falling over the forehead. Tags: Brown, Curly, Fringe, Medium, Oval Face Shape, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0033",
  "title": "棕发直渐变收尾后梳蓬松发型",
  "category": "Taper 渐层",
  "tags": [
   "Brown",
   "Round Face Shape",
   "Straight",
   "taper",
   "Thick",
   "Volume"
  ],
  "prompt": "Men's hairstyle reference: straight brown hair, brushed back off the face, with a tapered finish, with strong volume, thick and dense. Tags: Brown, Round Face Shape, Straight, taper, Thick, Volume. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0034",
  "title": "棕发中长飞机头侧分经典发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Classic",
   "Medium",
   "Oval Face Shape",
   "Quiff",
   "Side Part"
  ],
  "prompt": "Men's hairstyle reference: medium-length brown hair, brushed up into a quiff, with a side part, a classic style. Tags: Brown, Classic, Medium, Oval Face Shape, Quiff, Side Part. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0036",
  "title": "棕发微卷飞机头纹理剪裁发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Brown",
   "Quiff",
   "Scissor Cut",
   "Square Face Shape",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: wavy brown hair, brushed up into a quiff, with a scissor-cut finish, with light texture, thick and dense. Tags: Brown, Quiff, Scissor Cut, Square Face Shape, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0038",
  "title": "棕发中长飞机头渐变收尾后梳发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Classic",
   "Medium",
   "Quiff",
   "Rectangle Face Shape",
   "taper"
  ],
  "prompt": "Men's hairstyle reference: medium-length brown hair, brushed up into a quiff, brushed back off the face, with a tapered finish, a classic style. Tags: Brown, Classic, Medium, Quiff, Rectangle Face Shape, taper. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0039",
  "title": "棕发卷飞机头经典剪裁发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Brown",
   "Classic",
   "Curly",
   "Quiff",
   "Scissor Cut",
   "Square Face Shape",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: curly brown hair, brushed up into a quiff, with a scissor-cut finish, a classic style. Tags: Brown, Classic, Curly, Quiff, Scissor Cut, Square Face Shape, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0041",
  "title": "棕发中长飞机头侧分经典浓密发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Classic",
   "Medium",
   "Quiff",
   "Round Face Shape",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: medium-length brown hair, brushed up into a quiff, with a side part, thick and dense, a classic style. Tags: Brown, Classic, Medium, Quiff, Round Face Shape, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0042",
  "title": "棕发中长飞机头渐变收尾经典发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Classic",
   "Medium",
   "Quiff",
   "Round Face Shape",
   "taper"
  ],
  "prompt": "Men's hairstyle reference: medium-length brown hair, brushed up into a quiff, with a tapered finish, a classic style. Tags: Brown, Classic, Medium, Quiff, Round Face Shape, taper. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0043",
  "title": "黑发短飞机头大背头经典发型",
  "category": "短发",
  "tags": [
   "Black",
   "Classic",
   "Dyed",
   "Oval Face Shape",
   "Quiff",
   "Scissor Cut",
   "Short",
   "Slicked Back"
  ],
  "prompt": "Men's hairstyle reference: short dyed black hair, brushed up into a quiff, slicked straight back, with a scissor-cut finish, a classic style. Tags: Black, Classic, Dyed, Oval Face Shape, Quiff, Scissor Cut, Short, Slicked Back. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1221",
  "title": "棕发短寸头经典细软发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Buzz Cut",
   "Classic",
   "Fine",
   "Oval Face Shape",
   "Receding",
   "Short",
   "Thinning"
  ],
  "prompt": "Men's hairstyle reference: short brown hair, cut very short all over, fine and soft, thinning, a classic style, with a receding hairline. Tags: Brown, Buzz Cut, Classic, Fine, Oval Face Shape, Receding, Short, Thinning. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0047",
  "title": "棕发微卷经典剪裁发型",
  "category": "其他发型",
  "tags": [
   "Brown",
   "Classic",
   "Round Face Shape",
   "Scissor Cut",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: wavy brown hair, with a scissor-cut finish, a classic style. Tags: Brown, Classic, Round Face Shape, Scissor Cut, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1222",
  "title": "非洲卷高渐变纹理经典发型",
  "category": "Afro 非洲卷",
  "tags": [
   "Afro",
   "Classic",
   "Fade",
   "Oval Face Shape",
   "Skin Fade"
  ],
  "prompt": "Men's hairstyle reference: a full afro, with a high fade, with a skin fade, with light texture, a classic style. Tags: Afro, Classic, Fade, Oval Face Shape, Skin Fade. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0051",
  "title": "短卷渐变收尾剪裁发型",
  "category": "短发",
  "tags": [
   "Curly",
   "Scissor Cut",
   "Short",
   "Square Face Shape",
   "taper"
  ],
  "prompt": "Men's hairstyle reference: short curly hair, with a tapered finish, with a scissor-cut finish. Tags: Curly, Scissor Cut, Short, Square Face Shape, taper. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0052",
  "title": "灰发短短刘海凯撒头经典发型",
  "category": "短发",
  "tags": [
   "Classic",
   "Grey",
   "Oval Face Shape",
   "Scissor Cut",
   "Short",
   "Thinning"
  ],
  "prompt": "Men's hairstyle reference: very short grey hair, in a Caesar cut with a short straight fringe, with a scissor-cut finish, thinning, a classic style. Tags: Classic, Grey, Oval Face Shape, Scissor Cut, Short, Thinning. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0053",
  "title": "棕发短卷侧铲渐变纹理发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Curly",
   "Fade",
   "Fringe",
   "Round Face Shape",
   "Short",
   "Texture",
   "Thick",
   "Undercut"
  ],
  "prompt": "Men's hairstyle reference: short curly brown hair, with a fringe falling over the forehead, with shaved sides, with a fade, with light texture, thick and dense. Tags: Brown, Curly, Fade, Fringe, Round Face Shape, Short, Texture, Thick, Undercut. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0054",
  "title": "短非洲卷扭辫低渐变纹理发型",
  "category": "短发",
  "tags": [
   "Afro",
   "Fade",
   "Short",
   "Oval Face Shape",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: short black two-strand twists lying flat and close to the head, neat and compact, the twist tips slightly curled and just reaching the forehead, with a low fade on the sides. Tags: Afro, Fade, Short, Oval Face Shape, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0055",
  "title": "黑发短碎刘海法式碎盖纹理发型",
  "category": "短发",
  "tags": [
   "Black",
   "crop",
   "French Crop",
   "Fringe",
   "Round Face Shape",
   "Short",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: short black hair, in a French crop with a short textured fringe, with a choppy fringe, with light texture, thick and dense. Tags: Black, crop, French Crop, Fringe, Round Face Shape, Short, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0056",
  "title": "微卷渐变收尾后梳经典发型",
  "category": "Taper 渐层",
  "tags": [
   "Classic",
   "Rectangle Face Shape",
   "taper",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: wavy hair, brushed back off the face, with a tapered finish, thick and dense, a classic style. Tags: Classic, Rectangle Face Shape, taper, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0057",
  "title": "黑发中长卷纹理经典发型",
  "category": "中长发",
  "tags": [
   "Black",
   "Classic",
   "Curly",
   "Dyed",
   "Medium",
   "Square Face Shape",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length loose dark-brown curls falling over the forehead and past the ears, a soft natural curl pattern with relaxed volume. Tags: Black, Classic, Curly, Dyed, Medium, Square Face Shape, Texture, Wavy. Front-facing portrait on a light grey background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0058",
  "title": "中长卷刘海剪裁发型",
  "category": "中长发",
  "tags": [
   "Curly",
   "Fringe",
   "Medium",
   "Scissor Cut",
   "Square Face Shape",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length curly hair, with a fringe falling over the forehead, with a scissor-cut finish. Tags: Curly, Fringe, Medium, Scissor Cut, Square Face Shape, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0059",
  "title": "黑发长盒式辫中分发型",
  "category": "Braids 辫发",
  "tags": [
   "Black",
   "Braids",
   "Long",
   "Oval Face Shape"
  ],
  "prompt": "Men's hairstyle reference: long black braids in afro-textured hair, parted in the middle and falling straight down past the shoulders. Tags: Black, Braids, Long, Oval Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0061",
  "title": "黑发短非洲卷玉米辫辫发浓密发型",
  "category": "短发",
  "tags": [
   "Afro",
   "Black",
   "Braids",
   "Curly",
   "Oval Face Shape",
   "Short",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: short curly black hair, in a full afro shape, in tight cornrows, thick and dense. Tags: Afro, Black, Braids, Curly, Oval Face Shape, Short, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0063",
  "title": "黑发短寸头中渐变经典发型",
  "category": "短发",
  "tags": [
   "Black",
   "Classic",
   "crop",
   "Fade",
   "Short",
   "Square Face Shape"
  ],
  "prompt": "Men's hairstyle reference: very short flat black close crop, almost buzz length, no visible curl texture, a sharp straight hairline, and a mid fade on the sides. Tags: Black, Classic, crop, Fade, Short, Square Face Shape. Front-facing portrait on a light grey background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0064",
  "title": "非洲卷发际刻线寸头贴皮渐变发型",
  "category": "寸头 Buzz Cut",
  "tags": [
   "Afro",
   "Buzz Cut",
   "Round Face Shape",
   "Skin Fade",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: a full afro, cut very short all over, with a shaved line design at the hairline, with a skin fade, with light texture. Tags: Afro, Buzz Cut, Round Face Shape, Skin Fade, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0065",
  "title": "黑发短非洲卷中渐变浓密发型",
  "category": "短发",
  "tags": [
   "Afro",
   "Black",
   "crop",
   "Curly",
   "Fade",
   "Round Face Shape",
   "Short",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: short flat neat black afro-textured crop, low and tidy with no spikes and no tall volume, and a medium fade on the sides. Tags: Afro, Black, crop, Curly, Fade, Round Face Shape, Short, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1223",
  "title": "长直层次经典发型",
  "category": "长发",
  "tags": [
   "Classic",
   "Long",
   "Normal",
   "Oval Face Shape",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: long straight hair, with layered ends, a classic style. Tags: Classic, Long, Normal, Oval Face Shape, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0067",
  "title": "短寸头发型",
  "category": "短发",
  "tags": [
   "Buzz Cut",
   "Oval Face Shape",
   "Short",
   "Square Face Shape"
  ],
  "prompt": "Men's hairstyle reference: uniform full buzz cut in sandy light brown, even short length all over, full thick coverage, and a straight natural hairline with no thinning or recession. Tags: Buzz Cut, Oval Face Shape, Short, Square Face Shape. Front-facing portrait on a light grey background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0069",
  "title": "长微卷海滩感发型",
  "category": "长发",
  "tags": [
   "Long",
   "Normal",
   "Oval Face Shape",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: long wavy hair, with a relaxed beachy feel. Tags: Long, Normal, Oval Face Shape, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0070",
  "title": "金发中长微卷狼尾纹理柔顺发型",
  "category": "中长发",
  "tags": [
   "Blonde",
   "Medium",
   "Mullet",
   "Oval Face Shape",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length wavy blond hair, with a mullet tail at the back, with light texture, smooth and sleek. Tags: Blonde, Medium, Mullet, Oval Face Shape, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0072",
  "title": "金发中长微卷飞机头凌乱纹理发型",
  "category": "中长发",
  "tags": [
   "Blonde",
   "Classic",
   "Long Face Shape",
   "Medium",
   "Quiff",
   "Texture",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length wavy blond hair, brushed up into a quiff, tousled, with light texture, thick and dense, a classic style. Tags: Blonde, Classic, Long Face Shape, Medium, Quiff, Texture, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0073",
  "title": "非洲卷渐变收尾浓密发型",
  "category": "Afro 非洲卷",
  "tags": [
   "Afro",
   "Curly",
   "Square Face Shape",
   "taper",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: short tapered afro with faded sides, tight black curls with warm brown tips, compact and neat, clearly much smaller than a full round afro. Tags: Afro, Curly, Square Face Shape, taper, Thick. Front-facing portrait on a light grey background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0075",
  "title": "中长微卷凌乱纹理浓密发型",
  "category": "中长发",
  "tags": [
   "Medium",
   "Square Face Shape",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length wavy hair, tousled, thick and dense, with light texture. Tags: Medium, Square Face Shape, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0076",
  "title": "黑发非洲卷辫发纹理粗硬发型",
  "category": "Afro 非洲卷",
  "tags": [
   "Afro",
   "Black",
   "Braids",
   "Coarse",
   "Oval Face Shape",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: black hair, in a full afro shape, in braids, coarse, with light texture. Tags: Afro, Black, Braids, Coarse, Oval Face Shape, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0077",
  "title": "黑发短直大背头侧分侧铲发型",
  "category": "Undercut 侧铲",
  "tags": [
   "Beard",
   "Oval Face Shape",
   "Side Part",
   "Slicked Back",
   "Thick",
   "Undercut",
   "Black",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: sleek straight dark hair slicked straight back, smooth and glossy with no waves, a tight undercut and a visible side part. Tags: Beard, Oval Face Shape, Side Part, Slicked Back, Thick, Undercut, Black, Straight. Front-facing portrait on a light grey background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0079",
  "title": "棕发刺头高渐变纹理发型",
  "category": "Fade 渐变",
  "tags": [
   "Brown",
   "Fade",
   "Square Face Shape",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: brown hair, styled up in short spikes, with a high fade, with light texture, thick and dense. Tags: Brown, Fade, Square Face Shape, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0080",
  "title": "棕发高渐变纹理浓密发型",
  "category": "Fade 渐变",
  "tags": [
   "Brown",
   "Fade",
   "Round Face Shape",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: brown hair, with a high fade, thick and dense, with light texture. Tags: Brown, Fade, Round Face Shape, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0082",
  "title": "棕发短碎刘海纹理浓密发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Fringe",
   "Short",
   "Square Face Shape",
   "Texture",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: short brown messy textured cut with an uneven tousled fringe falling forward over the forehead, choppy layers, and a natural messy finish with no neat straight fringe line. Tags: Brown, Fringe, Short, Square Face Shape, Texture, Thick, Wavy. Front-facing portrait on a light grey background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1224",
  "title": "棕灰短发上梳纹理渐变收尾发型",
  "category": "短发",
  "tags": [
   "Grey",
   "Rectangle Face Shape",
   "Short",
   "taper",
   "Brown",
   "Texture",
   "Volume"
  ],
  "prompt": "Men's hairstyle reference: short dark-brown hair with grey salt-and-pepper strands, the top combed smoothly back and slightly up, lying flat and close to the head with no spikes and no tall volume, short tapered sides. Tags: Grey, Rectangle Face Shape, Short, taper, Brown, Texture, Volume. Front-facing portrait on a light grey background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0084",
  "title": "棕发长卷侧分纹理年代复古发型",
  "category": "长发",
  "tags": [
   "Brown",
   "Curly",
   "Long",
   "Oval Face Shape",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: long curly brown hair, with a side part, with light texture, a vintage style. Tags: Brown, Curly, Long, Oval Face Shape, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0085",
  "title": "卷飞机头经典剪裁浓密发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Classic",
   "Curly",
   "Oval Face Shape",
   "Quiff",
   "Scissor Cut",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: curly hair, brushed up into a quiff, with a scissor-cut finish, thick and dense, a classic style. Tags: Classic, Curly, Oval Face Shape, Quiff, Scissor Cut, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0086",
  "title": "棕发波浪飞机头剪裁发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Oval Face Shape",
   "Scissor Cut",
   "Wavy",
   "Brown",
   "Quiff",
   "Short"
  ],
  "prompt": "Men's hairstyle reference: brown wavy quiff swept back with the forehead fully clear and no fringe, soft natural waves, and short back and sides. Tags: Oval Face Shape, Scissor Cut, Wavy, Brown, Quiff, Short. Front-facing portrait on a light grey background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0088",
  "title": "短卷纹理经典发型",
  "category": "短发",
  "tags": [
   "Classic",
   "Curly",
   "Long Face Shape",
   "Short",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-short loose wavy dark-brown curls, soft large relaxed waves rather than tight curls, natural volume, scissor cut. Tags: Classic, Curly, Long Face Shape, Short, Texture, Wavy. Front-facing portrait on a light grey background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0089",
  "title": "短卷凯撒头碎盖渐变收尾发型",
  "category": "短发",
  "tags": [
   "Classic",
   "crop",
   "Curly",
   "Fringe",
   "Long Face Shape",
   "Short",
   "taper",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: short curly hair, in a Caesar cut with a short straight fringe, in a short textured crop, with a tapered finish, with light texture, a classic style. Tags: Classic, crop, Curly, Fringe, Long Face Shape, Short, taper, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0090",
  "title": "中长卷狼尾凌乱纹理发型",
  "category": "中长发",
  "tags": [
   "Curly",
   "Medium",
   "Mullet",
   "Round Face Shape",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: medium-length curly hair, with a mullet tail at the back, tousled, with light texture. Tags: Curly, Medium, Mullet, Round Face Shape, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1225",
  "title": "棕发中长卷中分凌乱纹理发型",
  "category": "中长发",
  "tags": [
   "90s Throwback",
   "Brown",
   "Curly",
   "Medium",
   "Scissor Cut",
   "Square Face Shape",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length curly brown hair, with a centre part, with a scissor-cut finish, tousled, with light texture, a 90s throwback style. Tags: 90s Throwback, Brown, Curly, Medium, Scissor Cut, Square Face Shape, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0094",
  "title": "直帘式刘海中分纹理发型",
  "category": "Fringe 刘海",
  "tags": [
   "90s Throwback",
   "Centre Part",
   "Fringe",
   "Straight",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: straight hair, with a curtain fringe parted in the middle, with a centre part, with light texture, thick and dense, a 90s throwback style. Tags: 90s Throwback, Centre Part, Fringe, Straight, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0096",
  "title": "棕发中长后梳蓬松发型",
  "category": "中长发",
  "tags": [
   "Diamond Face Shape",
   "Texture",
   "Volume",
   "Brown",
   "Medium",
   "Slicked Back"
  ],
  "prompt": "Men's hairstyle reference: smooth brown hair swept back with generous volume on top and grown-out longer sides, sleek and flowing, lying smoothly with no spikes and nothing sticking up. Tags: Diamond Face Shape, Texture, Volume, Brown, Medium, Slicked Back. Front-facing portrait on a light grey background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0100",
  "title": "灰发中长直侧分后梳剪裁发型",
  "category": "中长发",
  "tags": [
   "Grey",
   "Medium",
   "Oval Face Shape",
   "Scissor Cut",
   "Side Part",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight grey hair, brushed back off the face, with a side part, with a scissor-cut finish. Tags: Grey, Medium, Oval Face Shape, Scissor Cut, Side Part, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0101",
  "title": "短直侧分经典细软发型",
  "category": "短发",
  "tags": [
   "Classic",
   "Fine",
   "Oval Face Shape",
   "Short",
   "Side Part",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: short straight medium-brown hair with a classic side part, neat fine texture, short tapered sides. Tags: Classic, Fine, Oval Face Shape, Short, Side Part, Straight. Front-facing portrait on a light grey background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0102",
  "title": "中长卷凌乱纹理细软发型",
  "category": "中长发",
  "tags": [
   "Curly",
   "Fine",
   "Fringe",
   "Medium",
   "Oval Face Shape",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: medium-length curly hair, with a fringe falling over the forehead, tousled, fine and soft, with light texture. Tags: Curly, Fine, Fringe, Medium, Oval Face Shape, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0103",
  "title": "棕发挑染长刘海上梳侧分发型",
  "category": "短发",
  "tags": [
   "90s Throwback",
   "Blonde",
   "Fringe",
   "Short",
   "Side Part",
   "Triangle Face Shape",
   "Brown",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: dark-brown hair with blonde highlights, side-parted, swept up with volume and a long fringe falling to one side. Tags: 90s Throwback, Blonde, Fringe, Short, Side Part, Triangle Face Shape, Brown, Wavy. Front-facing portrait on a light grey background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0104",
  "title": "微卷侧分经典剪裁发型",
  "category": "Side Part 侧分",
  "tags": [
   "Classic",
   "Fine",
   "Scissor Cut",
   "Side Part",
   "Triangle Face Shape",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: wavy hair, with a side part, with a scissor-cut finish, fine and soft, a classic style. Tags: Classic, Fine, Scissor Cut, Side Part, Triangle Face Shape, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0105",
  "title": "飞机头贴皮渐变发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Quiff",
   "Skin Fade",
   "Square Face Shape"
  ],
  "prompt": "Men's hairstyle reference: blonde quiff with a long top swept up and back, tight skin fade on the sides. Tags: Quiff, Skin Fade, Square Face Shape. Front-facing portrait on a light grey background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0112",
  "title": "棕发中长波浪后梳渐变收尾发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Classic",
   "Round Face Shape",
   "Thick",
   "Wavy",
   "Medium",
   "Slicked Back",
   "taper"
  ],
  "prompt": "Men's hairstyle reference: medium-length brown hair with loose waves, swept back off the forehead, waves reaching down to the ears, natural thick volume. Tags: Brown, Classic, Round Face Shape, Thick, Wavy, Medium, Slicked Back, taper. Front-facing portrait on a light grey background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0113",
  "title": "短卷飞机头浓密发型",
  "category": "短发",
  "tags": [
   "Curly",
   "Oval Face Shape",
   "Quiff",
   "Short",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: short thick hair with a textured top swept up and back into a pronounced quiff, short neat sides. Tags: Curly, Oval Face Shape, Quiff, Short, Thick. Front-facing portrait on a light grey background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0114",
  "title": "金发中长卷纹理浓密发型",
  "category": "中长发",
  "tags": [
   "Blonde",
   "Brown",
   "Curly",
   "Oval Face Shape",
   "Texture",
   "Thick",
   "Medium"
  ],
  "prompt": "Men's hairstyle reference: medium-length curly blond hair, thick and dense, with light texture. Tags: Blonde, Brown, Curly, Oval Face Shape, Texture, Thick, Medium. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0115",
  "title": "棕发中长蓬巴杜纹理经典发型",
  "category": "中长发",
  "tags": [
   "Classic",
   "Grey",
   "Medium",
   "Oval Face Shape",
   "Pompadour",
   "Scissor Cut",
   "Texture",
   "Brown"
  ],
  "prompt": "Men's hairstyle reference: medium-length dark-brown textured pompadour, top swept up and back with volume, scissor-cut sides. Tags: Classic, Grey, Medium, Oval Face Shape, Pompadour, Scissor Cut, Texture, Brown. Front-facing portrait on a light grey background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0117",
  "title": "黑发短侧分高渐变平头发型",
  "category": "短发",
  "tags": [
   "Fade",
   "Round Face Shape",
   "Short",
   "Straight",
   "Side Part"
  ],
  "prompt": "Men's hairstyle reference: short smooth crew cut swept to the side, clean straight finish with no fringe, high fade on the sides. Tags: Fade, Round Face Shape, Short, Straight, Side Part. Front-facing portrait on a light grey background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0118",
  "title": "中长直大背头经典剪裁发型",
  "category": "中长发",
  "tags": [
   "Classic",
   "Medium",
   "Scissor Cut",
   "Slicked Back",
   "Square Face Shape",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: medium-length blonde hair slicked straight back with volume and a side part. Tags: Classic, Medium, Scissor Cut, Slicked Back, Square Face Shape, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0121",
  "title": "中长细软后梳发型",
  "category": "中长发",
  "tags": [
   "Fine",
   "Rectangle Face Shape",
   "Medium",
   "Slicked Back"
  ],
  "prompt": "Men's hairstyle reference: medium-length fine hair swept back off the face, ending around ear and jaw level, no centre part, not past the shoulders. Tags: Fine, Rectangle Face Shape, Medium, Slicked Back. Front-facing portrait on a light grey background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0122",
  "title": "中长凌乱纹理细软发型",
  "category": "中长发",
  "tags": [
   "Fine",
   "Medium",
   "Square Face Shape",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: medium-length hair, tousled, fine and soft, with light texture. Tags: Fine, Medium, Square Face Shape, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0124",
  "title": "金发中长直侧分纹理浓密发型",
  "category": "中长发",
  "tags": [
   "Blonde",
   "Medium",
   "Side Part",
   "Square Face Shape",
   "Straight",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight blond hair, with a side part, thick and dense, with light texture. Tags: Blonde, Medium, Side Part, Square Face Shape, Straight, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0126",
  "title": "金发中长直纹理细软柔顺发型",
  "category": "中长发",
  "tags": [
   "Blonde",
   "Fine",
   "Medium",
   "Square Face Shape",
   "Straight",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight blond hair, fine and soft, with light texture, smooth and sleek. Tags: Blonde, Fine, Medium, Square Face Shape, Straight, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0128",
  "title": "金发直凌乱纹理发型",
  "category": "其他发型",
  "tags": [
   "Blonde",
   "Dyed",
   "Square Face Shape",
   "Straight",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: straight dyed blond hair, tousled, with light texture. Tags: Blonde, Dyed, Square Face Shape, Straight, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1226",
  "title": "棕发短凌乱纹理发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Oval Face Shape",
   "Short",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: short brown hair, tousled, with light texture. Tags: Brown, Oval Face Shape, Short, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0132",
  "title": "棕发短微卷大背头湿发感经典发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Classic",
   "Oval Face Shape",
   "Short",
   "Slicked Back",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: short wavy brown hair, slicked straight back, with a wet look, a classic style. Tags: Brown, Classic, Oval Face Shape, Short, Slicked Back, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0133",
  "title": "棕发微卷后梳经典浓密发型",
  "category": "其他发型",
  "tags": [
   "Brown",
   "Classic",
   "Rectangle Face Shape",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: wavy brown hair, brushed back off the face, thick and dense, a classic style. Tags: Brown, Classic, Rectangle Face Shape, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0134",
  "title": "棕发短直飞机头侧分经典发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Classic",
   "Quiff",
   "Short",
   "Side Part",
   "Square Face Shape",
   "Straight",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: short straight brown hair, brushed up into a quiff, with a side part, thick and dense, a classic style. Tags: Brown, Classic, Quiff, Short, Side Part, Square Face Shape, Straight, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0135",
  "title": "灰发后梳经典稀疏发型",
  "category": "其他发型",
  "tags": [
   "Beard",
   "Classic",
   "Grey",
   "Round Face Shape",
   "Thinning"
  ],
  "prompt": "Men's hairstyle reference: grey hair, brushed back off the face, thinning, a classic style, worn with a beard. Tags: Beard, Classic, Grey, Round Face Shape, Thinning. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0137",
  "title": "中长卷狼尾剪裁现代感发型",
  "category": "中长发",
  "tags": [
   "Curly",
   "Medium",
   "Mullet",
   "Scissor Cut",
   "Square Face Shape",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length curly hair, with a mullet tail at the back, with a scissor-cut finish, a modern feel. Tags: Curly, Medium, Mullet, Scissor Cut, Square Face Shape, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0138",
  "title": "棕发中长直凌乱纹理剪裁发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Medium",
   "Oval Face Shape",
   "Scissor Cut",
   "Straight",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight brown hair, with a scissor-cut finish, tousled, with light texture. Tags: Brown, Medium, Oval Face Shape, Scissor Cut, Straight, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0139",
  "title": "中长直湿发感复古发型",
  "category": "中长发",
  "tags": [
   "90s Throwback",
   "Fringe",
   "Medium",
   "Oval Face Shape",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight hair, with a fringe falling over the forehead, with a wet look, a 90s throwback style. Tags: 90s Throwback, Fringe, Medium, Oval Face Shape, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0142",
  "title": "棕发中长帘式刘海湿发感纹理发型",
  "category": "中长发",
  "tags": [
   "90s Throwback",
   "Brown",
   "Medium",
   "Round Face Shape"
  ],
  "prompt": "Men's hairstyle reference: medium-length brown hair, with a curtain fringe parted in the middle, with a wet look, with light texture, a 90s throwback style. Tags: 90s Throwback, Brown, Medium, Round Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0144",
  "title": "中长微卷高蓬巴杜浓密发型",
  "category": "中长发",
  "tags": [
   "Medium",
   "Pompadour",
   "Square Face Shape",
   "Thick",
   "Wavy",
   "Volume"
  ],
  "prompt": "Men's hairstyle reference: a very tall, high-volume pompadour with dramatic height on top, slightly wavy thick hair swept up and back, medium-length sides. Tags: Medium, Pompadour, Square Face Shape, Thick, Wavy, Volume. Front-facing portrait on a light grey background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0147",
  "title": "中长非洲卷粗硬发型",
  "category": "中长发",
  "tags": [
   "Afro",
   "Coarse",
   "Curly",
   "Diamond Face Shape",
   "Medium"
  ],
  "prompt": "Men's hairstyle reference: medium-length curly hair, in a full afro shape, coarse. Tags: Afro, Coarse, Curly, Diamond Face Shape, Medium. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0148",
  "title": "黑发长脏辫纹理浓密发型",
  "category": "长发",
  "tags": [
   "Black",
   "Long",
   "Round Face Shape",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: long black hair, in long dreadlocks, thick and dense, with light texture. Tags: Black, Long, Round Face Shape, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0149",
  "title": "棕发短纹理经典细软发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Classic",
   "Fine",
   "Oval Face Shape",
   "Short",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: short brown textured cut swept to the side, forehead fully clear with no fringe falling forward, fine neat texture. Tags: Brown, Classic, Fine, Oval Face Shape, Short, Texture. Front-facing portrait on a light grey background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0150",
  "title": "棕发短狼尾平头纹理发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Fine",
   "Mullet",
   "Oval Face Shape",
   "Short",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: short modern mullet with a short textured crew-cut top, short tapered sides, and only a short tail at the nape, not a long mullet. Tags: Brown, Fine, Mullet, Oval Face Shape, Short, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0152",
  "title": "棕发中长直复古发型",
  "category": "中长发",
  "tags": [
   "90s Throwback",
   "Brown",
   "Medium",
   "Normal",
   "Straight",
   "Triangle Face Shape"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight brown hair, a 90s throwback style. Tags: 90s Throwback, Brown, Medium, Normal, Straight, Triangle Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0153",
  "title": "棕发直纹理浓密发型",
  "category": "其他发型",
  "tags": [
   "Brown",
   "Round Face Shape",
   "Straight",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: straight brown hair, thick and dense, with light texture. Tags: Brown, Round Face Shape, Straight, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0155",
  "title": "黑发中长玉米辫后梳辫发",
  "category": "Braids 辫发",
  "tags": [
   "Black",
   "Braids",
   "Oval Face Shape"
  ],
  "prompt": "Men's hairstyle reference: long black stitch braids pulled back from the face, cornrows braided tight along the scalp on top, gathered into a long braided ponytail at the back. Tags: Black, Braids, Oval Face Shape. Front-facing portrait on a light grey background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0156",
  "title": "棕发中长微卷后梳复古经典发型",
  "category": "中长发",
  "tags": [
   "90s Throwback",
   "Brown",
   "Classic",
   "Medium",
   "Slicked Back",
   "Rectangle Face Shape",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length wavy brown hair, brushed back off the face, slicked straight back, thick and dense, a classic style, a 90s throwback style. Tags: 90s Throwback, Brown, Classic, Medium, Slicked Back, Rectangle Face Shape, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0157",
  "title": "灰发短寸头",
  "category": "短发",
  "tags": [
   "Grey",
   "Buzz Cut",
   "Normal",
   "Short"
  ],
  "prompt": "Men's hairstyle reference: very short buzz cut in light silver-grey, even length all over, clean hairline. Tags: Grey, Buzz Cut, Normal, Short. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0159",
  "title": "黑发中长微卷后梳浓密发型",
  "category": "中长发",
  "tags": [
   "Square Face Shape",
   "Texture",
   "Thick",
   "Black",
   "Medium",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length thick wavy hair swept back, loose waves reaching down to the ears, textured natural volume, not a short crop. Tags: Square Face Shape, Texture, Thick, Black, Medium, Wavy. Front-facing portrait on a light grey background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0161",
  "title": "灰发非洲卷纹理浓密发型",
  "category": "Afro 非洲卷",
  "tags": [
   "Afro",
   "Grey",
   "Square Face Shape",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: grey hair, in a full afro shape, thick and dense, with light texture. Tags: Afro, Grey, Square Face Shape, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0163",
  "title": "飞机头纹理蓬松发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Fine",
   "Quiff",
   "Round Face Shape",
   "Texture",
   "Volume"
  ],
  "prompt": "Men's hairstyle reference: smooth side-swept bouffant quiff with a side part in light brown, the top swept smoothly over to one side with soft volume, short neat sides, fine textured hair. Tags: Fine, Quiff, Round Face Shape, Texture, Volume. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0165",
  "title": "棕发中长凌乱纹理浓密发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Fringe",
   "Medium",
   "Texture",
   "Thick",
   "Triangle Face Shape"
  ],
  "prompt": "Men's hairstyle reference: medium-length brown hair, with a fringe falling over the forehead, tousled, thick and dense, with light texture. Tags: Brown, Fringe, Medium, Texture, Thick, Triangle Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0167",
  "title": "金发中长微卷大背头经典剪裁发型",
  "category": "中长发",
  "tags": [
   "Blonde",
   "Classic",
   "Medium",
   "Scissor Cut",
   "Slicked Back",
   "Square Face Shape",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length wavy blond hair, slicked straight back, with a scissor-cut finish, thick and dense, a classic style. Tags: Blonde, Classic, Medium, Scissor Cut, Slicked Back, Square Face Shape, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0168",
  "title": "金发中长直大背头蓬松经典发型",
  "category": "中长发",
  "tags": [
   "Blonde",
   "Classic",
   "Medium",
   "Oval Face Shape",
   "Slicked Back",
   "Straight",
   "Thick",
   "Volume"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight blond hair, slicked straight back, with strong volume, thick and dense, a classic style. Tags: Blonde, Classic, Medium, Oval Face Shape, Slicked Back, Straight, Thick, Volume. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0170",
  "title": "棕发短卷渐变收尾纹理浓密发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Curly",
   "Oval Face Shape",
   "Short",
   "taper",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: short curly brown hair, with a tapered finish, thick and dense, with light texture. Tags: Brown, Curly, Oval Face Shape, Short, taper, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0172",
  "title": "棕发微卷大背头",
  "category": "Slick Back 大背头",
  "tags": [
   "Brown",
   "Oval Face Shape",
   "Slicked Back",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: wavy brown hair, slicked straight back. Tags: Brown, Oval Face Shape, Slicked Back, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0174",
  "title": "棕发中长帘式刘海中分复古发型",
  "category": "中长发",
  "tags": [
   "90s Throwback",
   "Brown",
   "Centre Part",
   "Fringe",
   "Medium",
   "Square Face Shape",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: medium-length brown hair, with a curtain fringe parted in the middle, with a centre part, thick and dense, a 90s throwback style. Tags: 90s Throwback, Brown, Centre Part, Fringe, Medium, Square Face Shape, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0175",
  "title": "中长卷剪裁发型",
  "category": "中长发",
  "tags": [
   "Curly",
   "Medium",
   "Scissor Cut",
   "Square Face Shape",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length curly hair, with a scissor-cut finish. Tags: Curly, Medium, Scissor Cut, Square Face Shape, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0176",
  "title": "短非洲卷经典浓密粗硬发型",
  "category": "短发",
  "tags": [
   "Afro",
   "Beard",
   "Classic",
   "Coarse",
   "Round Face Shape",
   "Short",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: tight close-cropped afro in black sitting flat and close to the head, very short all over with minimal height, coarse thick hair, clean-shaven. Tags: Afro, Beard, Classic, Coarse, Round Face Shape, Short, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0177",
  "title": "直蓬巴杜飞机头经典发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Classic",
   "Oval Face Shape",
   "Pompadour",
   "Quiff",
   "Straight",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: straight hair, swept up into a pompadour, brushed up into a quiff, thick and dense, a classic style. Tags: Classic, Oval Face Shape, Pompadour, Quiff, Straight, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0179",
  "title": "棕发直飞机头渐变收尾经典发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Beard",
   "Brown",
   "Classic",
   "Oval Face Shape",
   "Quiff",
   "Scissor Cut",
   "Straight",
   "taper",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: straight brown hair, brushed up into a quiff, with a tapered finish, with a scissor-cut finish, thick and dense, a classic style, worn with a beard. Tags: Beard, Brown, Classic, Oval Face Shape, Quiff, Scissor Cut, Straight, taper, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0181",
  "title": "金发中长直侧分纹理发型",
  "category": "中长发",
  "tags": [
   "Blonde",
   "Medium",
   "Side Part",
   "Square Face Shape",
   "Straight",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight blond hair, with a side part, with light texture. Tags: Blonde, Medium, Side Part, Square Face Shape, Straight, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0183",
  "title": "短飞机头美人尖渐变发型",
  "category": "短发",
  "tags": [
   "Classic",
   "Diamond Face Shape",
   "Fade",
   "Quiff",
   "Scissor Cut",
   "Short",
   "Widow's Peak"
  ],
  "prompt": "Men's hairstyle reference: short hair, brushed up into a quiff, with a widow's peak, with a fade, with a scissor-cut finish, a classic style. Tags: Classic, Diamond Face Shape, Fade, Quiff, Scissor Cut, Short, Widow's Peak. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0185",
  "title": "金发短直纹理细软挑染发型",
  "category": "短发",
  "tags": [
   "Blonde",
   "Brown",
   "Dyed",
   "Fine",
   "Short",
   "Square Face Shape",
   "Straight",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: short straight dyed blond hair, with highlights, fine and soft, with light texture. Tags: Blonde, Brown, Dyed, Fine, Short, Square Face Shape, Straight, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0187",
  "title": "金发中长美人尖浓密发型",
  "category": "中长发",
  "tags": [
   "Blonde",
   "Diamond Face Shape",
   "Medium",
   "Thick",
   "Widow's Peak"
  ],
  "prompt": "Men's hairstyle reference: medium-length dark blonde hair swept straight back with a distinct widow's peak at the front hairline, thick hair ending above the ears. Tags: Blonde, Diamond Face Shape, Medium, Thick, Widow's Peak. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0188",
  "title": "棕发短刺头渐变发型",
  "category": "短发",
  "tags": [
   "Oval Face Shape",
   "Scissor Cut",
   "Short",
   "Brown",
   "Fade"
  ],
  "prompt": "Men's hairstyle reference: brown fauxhawk with a spiky upright centre strip running front to back and very short faded sides. Tags: Oval Face Shape, Scissor Cut, Short, Brown, Fade. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0189",
  "title": "棕发短卷碎盖渐变收尾发型",
  "category": "短发",
  "tags": [
   "Brown",
   "crop",
   "Curly",
   "Oval Face Shape",
   "Short",
   "taper",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: very short straight tightly-tapered crop in brown-grey with an extremely short flat top and no curls. Tags: Brown, crop, Curly, Oval Face Shape, Short, taper, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0190",
  "title": "黑发短直侧分中渐变浓密发型",
  "category": "短发",
  "tags": [
   "Fade",
   "Short",
   "Side Part",
   "Square Face Shape",
   "Straight",
   "Thick",
   "Black"
  ],
  "prompt": "Men's hairstyle reference: short straight side-parted cut in solid black with a medium fade, thick hair combed neatly to the side, no dyed streaks. Tags: Fade, Short, Side Part, Square Face Shape, Straight, Thick, Black. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0191",
  "title": "短卷渐变纹理发型",
  "category": "短发",
  "tags": [
   "Beard",
   "Curly",
   "Fade",
   "Oval Face Shape",
   "Short",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: short curly hair, with a fade, with light texture, worn with a beard. Tags: Beard, Curly, Fade, Oval Face Shape, Short, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0192",
  "title": "棕发中长直中分复古发型",
  "category": "中长发",
  "tags": [
   "90s Throwback",
   "Normal",
   "Straight",
   "Triangle Face Shape",
   "Brown",
   "Medium"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight brown hair with a 90s centre part, falling to around the jaw and ears. Tags: 90s Throwback, Normal, Straight, Triangle Face Shape, Brown, Medium. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1227",
  "title": "棕发中长微卷复古剪裁发型",
  "category": "中长发",
  "tags": [
   "90s Throwback",
   "Beard",
   "Brown",
   "Grey",
   "Medium",
   "Oval Face Shape",
   "Scissor Cut",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length wavy brown hair, with a scissor-cut finish, a 90s throwback style, worn with a beard. Tags: 90s Throwback, Beard, Brown, Grey, Medium, Oval Face Shape, Scissor Cut, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0195",
  "title": "棕发微卷侧分经典剪裁发型",
  "category": "其他发型",
  "tags": [
   "Brown",
   "Classic",
   "Oval Face Shape",
   "Scissor Cut",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: wavy brown hair, with a side part, with a scissor-cut finish, a classic style. Tags: Brown, Classic, Oval Face Shape, Scissor Cut, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0196",
  "title": "灰发短直飞机头平头纹理发型",
  "category": "短发",
  "tags": [
   "Classic",
   "Fine",
   "Grey",
   "Quiff",
   "Short",
   "Square Face Shape",
   "Straight",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: short straight grey hair, brushed up into a quiff, in a short crew cut, with light texture, fine and soft, a classic style. Tags: Classic, Fine, Grey, Quiff, Short, Square Face Shape, Straight, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0197",
  "title": "微卷帘式刘海复古剪裁发型",
  "category": "其他发型",
  "tags": [
   "90s Throwback",
   "Oval Face Shape",
   "Scissor Cut",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: wavy hair, with a curtain fringe parted in the middle, with a scissor-cut finish, a 90s throwback style. Tags: 90s Throwback, Oval Face Shape, Scissor Cut, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0198",
  "title": "黑发短卷侧分渐变收尾湿发感发型",
  "category": "短发",
  "tags": [
   "Asian",
   "Black",
   "Classic",
   "Curly",
   "Long Face Shape",
   "Short",
   "Side Part",
   "taper",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: short curly black hair, with a side part, with a tapered finish, with a wet look, a classic style. Tags: Asian, Black, Classic, Curly, Long Face Shape, Short, Side Part, taper, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0199",
  "title": "棕发中长帘式刘海复古经典发型",
  "category": "中长发",
  "tags": [
   "90s Throwback",
   "Brown",
   "Classic",
   "Fine",
   "Medium",
   "Scissor Cut",
   "Short",
   "Square Face Shape"
  ],
  "prompt": "Men's hairstyle reference: medium-length brown hair, with a curtain fringe parted in the middle, with a scissor-cut finish, fine and soft, a classic style, a 90s throwback style. Tags: 90s Throwback, Brown, Classic, Fine, Medium, Scissor Cut, Short, Square Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0201",
  "title": "棕发短纹理前梳渐变发型",
  "category": "短发",
  "tags": [
   "Fade",
   "Normal",
   "Oval Face Shape",
   "Brown",
   "Short",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: Peaky Blinders style short textured undercut crop in brown, with a short forward-swept fringe and faded undercut sides. Tags: Fade, Normal, Oval Face Shape, Brown, Short, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0202",
  "title": "棕发中长刘海侧分渐变收尾发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Dyed",
   "Fringe",
   "Medium",
   "Side Part",
   "Square Face Shape",
   "taper",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: medium-length dyed brown hair, with a side part, with a fringe falling over the forehead, with a tapered finish, with light texture. Tags: Brown, Dyed, Fringe, Medium, Side Part, Square Face Shape, taper, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0203",
  "title": "灰发直帘式刘海中分纹理发型",
  "category": "Fringe 刘海",
  "tags": [
   "90s Throwback",
   "Centre Part",
   "Fine",
   "Fringe",
   "Grey",
   "Square Face Shape",
   "Straight",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: straight grey hair, with a curtain fringe parted in the middle, with a centre part, with light texture, fine and soft, a 90s throwback style. Tags: 90s Throwback, Centre Part, Fine, Fringe, Grey, Square Face Shape, Straight, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0205",
  "title": "黑发短直侧分正式经典发型",
  "category": "短发",
  "tags": [
   "Diamond Face Shape",
   "Side Part",
   "Short",
   "Straight",
   "Classic",
   "Black"
  ],
  "prompt": "Men's hairstyle reference: short straight black hair, with a side part, a formal style, a classic style. Tags: Diamond Face Shape, Side Part, Short, Straight, Classic, Black. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0210",
  "title": "中长飞机头刻线分界渐变发型",
  "category": "中长发",
  "tags": [
   "Fade",
   "Medium",
   "Quiff",
   "Razor Part",
   "Round Face Shape"
  ],
  "prompt": "Men's hairstyle reference: medium-length brown quiff swept up and back with a sharp razor part and faded sides. Tags: Fade, Medium, Quiff, Razor Part, Round Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0211",
  "title": "短直侧分经典发型",
  "category": "短发",
  "tags": [
   "Classic",
   "Diamond Face Shape",
   "Normal",
   "Short",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: short straight hair, with a side part, a classic style. Tags: Classic, Diamond Face Shape, Normal, Short, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0213",
  "title": "中长直经典发型",
  "category": "中长发",
  "tags": [
   "Classic",
   "Medium",
   "Normal",
   "Oval Face Shape",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight hair, a classic style. Tags: Classic, Medium, Normal, Oval Face Shape, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0214",
  "title": "染发短刘海纹理细软发型",
  "category": "短发",
  "tags": [
   "Dyed",
   "Fine",
   "Fringe",
   "Oval Face Shape",
   "Short",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: short dyed hair, with a short fringe, fine and soft, with light texture. Tags: Dyed, Fine, Fringe, Oval Face Shape, Short, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0215",
  "title": "直法式碎盖中渐变细软发型",
  "category": "Fade 渐变",
  "tags": [
   "Fade",
   "Fine",
   "French Crop",
   "Fringe",
   "Long Face Shape",
   "Skin Fade",
   "Straight",
   "Thin"
  ],
  "prompt": "Men's hairstyle reference: light brown French crop with a short straight fringe and a mid fade, fine thin straight hair. Tags: Fade, Fine, French Crop, Fringe, Long Face Shape, Skin Fade, Straight, Thin. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0217",
  "title": "卷侧分复古发型",
  "category": "Fringe 刘海",
  "tags": [
   "90s Throwback",
   "Curly",
   "Fringe",
   "Oval Face Shape"
  ],
  "prompt": "Men's hairstyle reference: curly hair, with a side part, with a fringe falling over the forehead, a 90s throwback style. Tags: 90s Throwback, Curly, Fringe, Oval Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0218",
  "title": "棕发飞机头侧分经典发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Classic",
   "Oval Face Shape",
   "Quiff",
   "Side Part",
   "Brown"
  ],
  "prompt": "Men's hairstyle reference: classic side-parted quiff in brown, the top swept up and over with a neat side part and classic scissor-cut sides. Tags: Classic, Oval Face Shape, Quiff, Side Part, Brown. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0220",
  "title": "黑发短非洲卷碎盖高渐变纹理发型",
  "category": "短发",
  "tags": [
   "Afro",
   "Black",
   "crop",
   "Fade",
   "Round Face Shape",
   "Short",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: short black hair, in a full afro shape, in a short textured crop, with a high fade, with light texture, thick and dense. Tags: Afro, Black, crop, Fade, Round Face Shape, Short, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0222",
  "title": "黑发非洲卷渐变浓密发型",
  "category": "Afro 非洲卷",
  "tags": [
   "Afro",
   "Black",
   "Curly",
   "Fade",
   "Rectangle Face Shape",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: compact tapered afro fade in black, short and flat on top with a clean tapered fade and a sharp defined hairline, thick hair. Tags: Afro, Black, Curly, Fade, Rectangle Face Shape, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0223",
  "title": "黑发短碎盖低渐变纹理发型",
  "category": "短发",
  "tags": [
   "Black",
   "crop",
   "Curly",
   "Fade",
   "Oval Face Shape",
   "Short",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: flat short textured crop in black with a low fade, the top very short and flat with light afro texture, thick hair. Tags: Black, crop, Curly, Fade, Oval Face Shape, Short, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0224",
  "title": "黑发长卷纹理剪裁浓密发型",
  "category": "长发",
  "tags": [
   "Asian Hair",
   "Black",
   "Curly",
   "Long",
   "Oval Face Shape",
   "Scissor Cut",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: long curly black hair, with a scissor-cut finish, thick and dense, with light texture. Tags: Asian Hair, Black, Curly, Long, Oval Face Shape, Scissor Cut, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0226",
  "title": "中长帘式刘海侧铲中分发型",
  "category": "中长发",
  "tags": [
   "90s Throwback",
   "Centre Part",
   "Medium",
   "Scissor Cut",
   "Square Face Shape",
   "Undercut"
  ],
  "prompt": "Men's hairstyle reference: medium-length hair, with a curtain fringe parted in the middle, with a centre part, with shaved sides, with a scissor-cut finish, a 90s throwback style. Tags: 90s Throwback, Centre Part, Medium, Scissor Cut, Square Face Shape, Undercut. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0227",
  "title": "金发短细软稀疏高发际线发型",
  "category": "短发",
  "tags": [
   "Blonde",
   "Diamond Face Shape",
   "Fine",
   "Receding",
   "Short",
   "Thnning"
  ],
  "prompt": "Men's hairstyle reference: short blond hair, with a high hairline, fine and soft, thinning. Tags: Blonde, Diamond Face Shape, Fine, Receding, Short, Thnning. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1228",
  "title": "棕发微卷刘海纹理浓密发型",
  "category": "Fringe 刘海",
  "tags": [
   "Brown",
   "Fringe",
   "Oval Face Shape",
   "Texture",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: wavy brown hair, with a fringe falling over the forehead, thick and dense, with light texture. Tags: Brown, Fringe, Oval Face Shape, Texture, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0233",
  "title": "黑发非洲卷低渐变发型",
  "category": "Afro 非洲卷",
  "tags": [
   "Afro",
   "Black",
   "Curly",
   "Oval Face Shape"
  ],
  "prompt": "Men's hairstyle reference: short cropped afro in black with a low fade, cropped close and flat on top, not tall or voluminous. Tags: Afro, Black, Curly, Oval Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0235",
  "title": "棕发短寸头细软稀疏发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Buzz Cut",
   "Fine",
   "Normal",
   "Rectangle Face Shape",
   "Short",
   "Thinning"
  ],
  "prompt": "Men's hairstyle reference: short brown hair, cut very short all over, fine and soft, thinning. Tags: Brown, Buzz Cut, Fine, Normal, Rectangle Face Shape, Short, Thinning. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0236",
  "title": "长直丸子头",
  "category": "长发",
  "tags": [
   "Long",
   "Normal",
   "Rectangle Face Shape",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: long straight hair, pulled up into a top knot. Tags: Long, Normal, Rectangle Face Shape, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0238",
  "title": "长微卷中分纹理剪裁发型",
  "category": "长发",
  "tags": [
   "Centre Part",
   "Long",
   "Scissor Cut",
   "Square Face Shape",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: long wavy hair, with a centre part, with a scissor-cut finish, with light texture. Tags: Centre Part, Long, Scissor Cut, Square Face Shape, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0239",
  "title": "红发直刘海贴皮渐变浓密发型",
  "category": "Fade 渐变",
  "tags": [
   "Coarse",
   "Diamond Face Shape",
   "Fringe",
   "Red",
   "Skin Fade",
   "Straight",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: ginger red short textured fringe swept over to one side with a tight skin fade, thick coarse hair. Tags: Coarse, Diamond Face Shape, Fringe, Red, Skin Fade, Straight, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0240",
  "title": "棕发中长帘式刘海发尾挑染纹理蓬松发型",
  "category": "中长发",
  "tags": [
   "90s Throwback",
   "Blonde",
   "Brown",
   "Dyed",
   "Medium",
   "Oval Face Shape",
   "Straight",
   "Texture",
   "Volume"
  ],
  "prompt": "Men's hairstyle reference: medium-length dark brown 90s curtain fringe with a centre part, textured with volume, only the very ends of the hair frosted blonde. Tags: 90s Throwback, Blonde, Brown, Dyed, Medium, Oval Face Shape, Straight, Texture, Volume. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0243",
  "title": "棕发长微卷中分剪裁发型",
  "category": "长发",
  "tags": [
   "Brown",
   "Long",
   "Scissor Cut",
   "Triangle Face Shape",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: long wavy brown hair, with a centre part, with a scissor-cut finish. Tags: Brown, Long, Scissor Cut, Triangle Face Shape, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0245",
  "title": "中长帘式刘海纹理复古发型",
  "category": "中长发",
  "tags": [
   "90s Throwback",
   "Fine",
   "Medium",
   "Square Face Shape",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: medium-length hair, with a curtain fringe parted in the middle, with light texture, fine and soft, a 90s throwback style. Tags: 90s Throwback, Fine, Medium, Square Face Shape, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1229",
  "title": "中长微卷帘式刘海剪裁浓密发型",
  "category": "中长发",
  "tags": [
   "Medium",
   "Scissor Cut",
   "Square Face Shape",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: long centre-parted curtain hair worn down, mostly straight with only a very slight natural wave, smooth and low in volume, thick hair falling past the ears on both sides. Tags: Medium, Scissor Cut, Square Face Shape, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0247",
  "title": "金发短直纹理复古发型",
  "category": "短发",
  "tags": [
   "90s Throwback",
   "Blonde",
   "Grey",
   "Oval Face Shape",
   "Short",
   "Straight",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: short straight textured blonde hair with natural grey streaks, a neat tidy 90s-style short cut with light texture on top and short sides. Tags: 90s Throwback, Blonde, Grey, Oval Face Shape, Short, Straight, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0248",
  "title": "棕发短直碎盖凌乱纹理发型",
  "category": "短发",
  "tags": [
   "Brown",
   "crop",
   "Fine",
   "Oval Face Shape",
   "Short",
   "Straight",
   "Texture",
   "Thinning"
  ],
  "prompt": "Men's hairstyle reference: short straight brown hair, in a short textured crop, tousled, with light texture, fine and soft, thinning. Tags: Brown, crop, Fine, Oval Face Shape, Short, Straight, Texture, Thinning. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0250",
  "title": "黑发短非洲卷中渐变纹理浓密发型",
  "category": "短发",
  "tags": [
   "Afro",
   "Black",
   "Fade",
   "Oval Face Shape",
   "Short",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: short black hair, in a full afro shape, with a mid fade, thick and dense, with light texture. Tags: Afro, Black, Fade, Oval Face Shape, Short, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0251",
  "title": "短凯撒头凌乱纹理发型",
  "category": "短发",
  "tags": [
   "Fringe",
   "Oval Face Shape",
   "Short",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: short hair, in a Caesar cut with a short straight fringe, tousled, with light texture, thick and dense. Tags: Fringe, Oval Face Shape, Short, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0252",
  "title": "微卷飞机头蓬松经典发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Classic",
   "Diamond Face Shape",
   "Oval Face Shape",
   "Quiff",
   "Round Face Shape",
   "Square Face Shape",
   "Straight",
   "Thick",
   "Volume",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: wavy hair, brushed up into a quiff, with strong volume, thick and dense, a classic style. Tags: Classic, Diamond Face Shape, Oval Face Shape, Quiff, Round Face Shape, Square Face Shape, Straight, Thick, Volume, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0253",
  "title": "中长直后梳浓密发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Medium",
   "Oval Face Shape",
   "Straight",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight brown hair slicked straight back off the face, full and thick with complete coverage and no thinning anywhere. Tags: Brown, Medium, Oval Face Shape, Straight, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0254",
  "title": "金发短细软稀疏高发际线发型",
  "category": "短发",
  "tags": [
   "Blonde",
   "Diamond Face Shape",
   "Fine",
   "Receding",
   "Short",
   "Thnning"
  ],
  "prompt": "Men's hairstyle reference: short fine blonde hair with a high receding hairline, thin-looking fine strands that still cover the whole top of the head, with no bald crown. Tags: Blonde, Diamond Face Shape, Fine, Receding, Short, Thnning. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0255",
  "title": "中长直后梳渐变收尾浓密发型",
  "category": "中长发",
  "tags": [
   "Diamond Face Shape",
   "Medium",
   "Straight",
   "Thick",
   "taper"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight hair swept fully back off the face, full and thick, with a tapered finish and the hair at the back long enough to cover the tops of the ears. Tags: Diamond Face Shape, Medium, Straight, Thick, taper. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0257",
  "title": "棕发中长微卷长刘海侧分经典发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Classic",
   "Fringe",
   "Medium",
   "Side Part",
   "Square Face Shape",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length wavy brown hair, with a long fringe, with a side part, a classic style. Tags: Brown, Classic, Fringe, Medium, Side Part, Square Face Shape, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1230",
  "title": "黑发短非洲卷低渐变经典发型",
  "category": "短发",
  "tags": [
   "Afro",
   "Black",
   "Classic",
   "Fade",
   "Round Face Shape",
   "Short"
  ],
  "prompt": "Men's hairstyle reference: short black hair, in a full afro shape, with a low fade, a classic style. Tags: Afro, Black, Classic, Fade, Round Face Shape, Short. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0260",
  "title": "中长卷刘海凌乱纹理发型",
  "category": "中长发",
  "tags": [
   "Curly",
   "Diamond Face Shape",
   "Medium",
   "Scissor Cut",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length curly hair, with a fringe falling over the forehead, with a scissor-cut finish, tousled, with light texture. Tags: Curly, Diamond Face Shape, Medium, Scissor Cut, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0261",
  "title": "棕发中长微卷侧铲纹理发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Medium",
   "Texture",
   "Triangle Face Shape",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length wavy brown hair, with shaved sides, with light texture. Tags: Brown, Medium, Texture, Triangle Face Shape, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0263",
  "title": "黑发短卷纹理发型",
  "category": "短发",
  "tags": [
   "Black",
   "Curly",
   "Oval Face Shape",
   "Short",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: short curly black hair, with light texture. Tags: Black, Curly, Oval Face Shape, Short, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0265",
  "title": "短直侧分经典剪裁发型",
  "category": "短发",
  "tags": [
   "Classic",
   "Round Face Shape",
   "Scissor Cut",
   "Short",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: short straight hair, with a side part, with a scissor-cut finish, a classic style. Tags: Classic, Round Face Shape, Scissor Cut, Short, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0267",
  "title": "黑发长卷中分后梳扎发发型",
  "category": "长发",
  "tags": [
   "Black",
   "Curly",
   "Long",
   "Scissor Cut",
   "Triangle Face Shape"
  ],
  "prompt": "Men's hairstyle reference: long black hair slicked completely flat back away from the face with a centre part, pulled back and tied behind the head, lying smooth and flat against the skull with the natural curl compressed. Tags: Black, Curly, Long, Scissor Cut, Triangle Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0269",
  "title": "棕发卷飞机头纹理经典发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Brown",
   "Classic",
   "Curly",
   "Oval Face Shape",
   "Quiff",
   "Texture",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: curly brown hair, brushed up into a quiff, with light texture, thick and dense, a classic style. Tags: Brown, Classic, Curly, Oval Face Shape, Quiff, Texture, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0270",
  "title": "黑发非洲卷中渐变经典浓密发型",
  "category": "Afro 非洲卷",
  "tags": [
   "Afro",
   "Black",
   "Classic",
   "Fade",
   "Round Face Shape",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: a short cropped afro with a medium fade, the top cropped short and fairly flat, with a classic neat outline and thick tight curls. Tags: Afro, Black, Classic, Fade, Round Face Shape, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0272",
  "title": "黑发非洲卷碎盖侧分纹理发型",
  "category": "Afro 非洲卷",
  "tags": [
   "Afro",
   "Black",
   "crop",
   "Round Face Shape",
   "Side Part",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: wavy black hair, in a full afro shape, with a side part, in a short textured crop, with light texture. Tags: Afro, Black, crop, Round Face Shape, Side Part, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0274",
  "title": "棕发微卷飞机头侧分纹理发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Brown",
   "Classic",
   "Fine",
   "Quiff",
   "Side Part",
   "Square Face Shape",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: wavy brown hair, brushed up into a quiff, with a side part, with light texture, fine and soft, a classic style. Tags: Brown, Classic, Fine, Quiff, Side Part, Square Face Shape, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0276",
  "title": "棕发均匀寸头发型",
  "category": "寸头 Buzz Cut",
  "tags": [
   "Brown",
   "Buzz Cut",
   "Grey",
   "Oval Face Shape"
  ],
  "prompt": "Men's hairstyle reference: a full even buzz cut in brown with a slight touch of grey, one uniform very short length all over with dense complete coverage, no thinning and no scalp showing through. Tags: Brown, Buzz Cut, Grey, Oval Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0277",
  "title": "漂白金短平头纹理发型",
  "category": "短发",
  "tags": [
   "Blonde",
   "Classic",
   "Coloured Hair",
   "Grey",
   "Oval Face Shape",
   "Short",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: a grown-out crew cut in bleached blonde with grey tones, a short textured top slightly grown out, in a classic crew shape with short sides. Tags: Blonde, Classic, Coloured Hair, Grey, Oval Face Shape, Short, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0279",
  "title": "棕发短直飞机头纹理现代感发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Quiff",
   "Short",
   "Square Face Shape",
   "Straight",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: short straight brown hair, brushed up into a quiff, with light texture, a modern feel. Tags: Brown, Quiff, Short, Square Face Shape, Straight, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0281",
  "title": "光头寸头",
  "category": "寸头 Buzz Cut",
  "tags": [
   "Buzz Cut",
   "Shaved Head",
   "Square Face Shape"
  ],
  "prompt": "Men's hairstyle reference: a shaved head, very short buzzed hair all over. Tags: Buzz Cut, Shaved Head, Square Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1231",
  "title": "棕发短纹理发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Short",
   "Square Face Shape",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: a short textured crop in dark brown, a neat short textured top with tidy short sides and completely dark brown hair with no grey. Tags: Brown, Short, Square Face Shape, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0283",
  "title": "棕发短纹理经典发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Classic",
   "Short",
   "Square Face Shape",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: short brown hair, with light texture, a classic style. Tags: Brown, Classic, Short, Square Face Shape, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0284",
  "title": "棕发短直飞机头纹理发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Quiff",
   "Short",
   "Square Face Shape",
   "Straight",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: short straight brown hair, brushed up into a quiff, with light texture. Tags: Brown, Quiff, Short, Square Face Shape, Straight, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0287",
  "title": "中长微卷美人尖",
  "category": "中长发",
  "tags": [
   "Diamond Face Shape",
   "Medium",
   "Normal",
   "Wavy",
   "Widow's Peak"
  ],
  "prompt": "Men's hairstyle reference: medium-length wavy hair swept back off the face, clearly exposing a distinct pointed widow's peak at the centre of the hairline, with natural medium density. Tags: Diamond Face Shape, Medium, Normal, Wavy, Widow's Peak. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0288",
  "title": "短直飞机头侧分经典发型",
  "category": "短发",
  "tags": [
   "Classic",
   "Oval Face Shape",
   "Quiff",
   "Scissor Cut",
   "Short",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: short straight hair, brushed up into a quiff, with a side part, with a scissor-cut finish, a classic style. Tags: Classic, Oval Face Shape, Quiff, Scissor Cut, Short, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0290",
  "title": "灰发短平头经典剪裁发型",
  "category": "短发",
  "tags": [
   "Classic",
   "Grey",
   "Round Face Shape",
   "Scissor Cut",
   "Short",
   "Thinning"
  ],
  "prompt": "Men's hairstyle reference: short grey hair, in a short crew cut, with a scissor-cut finish, thinning, a classic style. Tags: Classic, Grey, Round Face Shape, Scissor Cut, Short, Thinning. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0291",
  "title": "棕发短飞机头侧分经典发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Classic",
   "Oval Face Shape",
   "Quiff",
   "Scissor Cut",
   "Short"
  ],
  "prompt": "Men's hairstyle reference: short brown hair, brushed up into a quiff, with a side part, with a scissor-cut finish, a classic style. Tags: Brown, Classic, Oval Face Shape, Quiff, Scissor Cut, Short. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0294",
  "title": "直侧分后梳经典发型",
  "category": "短发",
  "tags": [
   "Classic",
   "Long Face Shape",
   "Side Part",
   "Straight",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: straight hair, brushed back off the face, with a side part, thick and dense, a classic style. Tags: Classic, Long Face Shape, Side Part, Straight, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0295",
  "title": "微卷飞机头侧分低渐变发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Classic",
   "Fade",
   "Quiff",
   "Square Face Shape",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: a smooth wavy quiff swept up and back with a side part and a low fade on the sides, thick hair in soft loose waves with no tight curls. Tags: Classic, Fade, Quiff, Square Face Shape, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0297",
  "title": "微卷后梳纹理复古发型",
  "category": "其他发型",
  "tags": [
   "90s Throwback",
   "Classic",
   "Oval Face Shape",
   "Scissor Cut",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: wavy hair, brushed back off the face, with a scissor-cut finish, with light texture, a 90s throwback style, a classic style. Tags: 90s Throwback, Classic, Oval Face Shape, Scissor Cut, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0299",
  "title": "棕发中长微卷狼尾侧铲纹理发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Medium",
   "Mullet",
   "Oval Face Shape",
   "Texture",
   "Thick",
   "Undercut",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length wavy brown hair, with a mullet tail at the back, with shaved sides, with light texture, thick and dense. Tags: Brown, Medium, Mullet, Oval Face Shape, Texture, Thick, Undercut, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0301",
  "title": "棕发短直经典剪裁发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Classic",
   "Round Face Shape",
   "Scissor Cut",
   "Short",
   "Straight",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: a short straight classic scissor cut in brown, completely straight hair with no curl at all, neat tapered sides and thick full coverage. Tags: Brown, Classic, Round Face Shape, Scissor Cut, Short, Straight, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0302",
  "title": "中长微卷浓密亚裔款发型",
  "category": "中长发",
  "tags": [
   "Asian",
   "Medium",
   "Oval Face Shape",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length wavy hair, thick and dense, an Asian style. Tags: Asian, Medium, Oval Face Shape, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0303",
  "title": "中长微卷纹理发型",
  "category": "中长发",
  "tags": [
   "Medium",
   "Oval Face Shape",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length wavy hair, with light texture. Tags: Medium, Oval Face Shape, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0305",
  "title": "黑发短直后梳经典浓密发型",
  "category": "短发",
  "tags": [
   "Black",
   "Classic",
   "Oval Face Shape",
   "Short",
   "Straight",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: short straight black hair combed straight back in a classic slicked-back style, thick, smooth and neat. Tags: Black, Classic, Oval Face Shape, Short, Straight, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0307",
  "title": "棕发长微卷后梳剪裁浓密发型",
  "category": "长发",
  "tags": [
   "Brown",
   "Long",
   "Oval Face Shape",
   "Scissor Cut",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: long brown wavy hair swept back off the face, thick loose waves falling to around shoulder length at the sides and back. Tags: Brown, Long, Oval Face Shape, Scissor Cut, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1232",
  "title": "棕发卷经典浓密粗硬发型",
  "category": "其他发型",
  "tags": [
   "Brown",
   "Classic",
   "Coarse",
   "Curly",
   "Rectangle Face Shape",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: thick coarse brown curls, longer and loose on top with diffused curls falling forward over the forehead, and shorter scissor-cut sides in a classic curly shape. Tags: Brown, Classic, Coarse, Curly, Rectangle Face Shape, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0310",
  "title": "棕发短平头侧分渐变收尾发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Classic",
   "Rectangle Face Shape",
   "Scissor Cut",
   "Short",
   "Side Part",
   "taper"
  ],
  "prompt": "Men's hairstyle reference: short brown hair, with a side part, in a short crew cut, with a tapered finish, with a scissor-cut finish, a classic style. Tags: Brown, Classic, Rectangle Face Shape, Scissor Cut, Short, Side Part, taper. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0311",
  "title": "染发直寸头细软发型",
  "category": "寸头 Buzz Cut",
  "tags": [
   "Buzz Cut",
   "Coloured Hair",
   "Dyed",
   "Fine",
   "Oval Face Shape",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: buzz cut dyed a pale pastel icy blue, uniform clipper-short length all over the head with a fine straight texture. Tags: Buzz Cut, Coloured Hair, Dyed, Fine, Oval Face Shape, Straight. The hairstyle's structure, length, fade and layering are clearly visible — a reference for men's character hairstyle design and adaptation."
 },
 {
  "m": "m0313",
  "title": "棕发微卷飞机头纹理浓密发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Brown",
   "Oval Face Shape",
   "Quiff",
   "Texture",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: wavy brown hair, brushed up into a quiff, thick and dense, with light texture. Tags: Brown, Oval Face Shape, Quiff, Texture, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1233",
  "title": "染发短寸头",
  "category": "短发",
  "tags": [
   "Buzz Cut",
   "Coloured Hair",
   "Dyed",
   "Oval Face Shape",
   "Short"
  ],
  "prompt": "Men's hairstyle reference: short dyed hair, cut very short all over. Tags: Buzz Cut, Coloured Hair, Dyed, Oval Face Shape, Short. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0317",
  "title": "棕发长卷纹理发型",
  "category": "长发",
  "tags": [
   "Brown",
   "Curly",
   "Long",
   "Oval Face Shape",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: long curly brown hair, with light texture. Tags: Brown, Curly, Long, Oval Face Shape, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0319",
  "title": "棕发中长卷纹理发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Curly",
   "Medium",
   "Oval Face Shape",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: medium-length curly brown hair, with light texture. Tags: Brown, Curly, Medium, Oval Face Shape, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0320",
  "title": "光头经典发型",
  "category": "光头 Shaved Head",
  "tags": [
   "Classic",
   "Round Face Shape",
   "Shaved Head"
  ],
  "prompt": "Men's hairstyle reference: a shaved head, very short buzzed hair all over, a classic style. Tags: Classic, Round Face Shape, Shaved Head. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1234",
  "title": "黑发短非洲卷中渐变发型",
  "category": "短发",
  "tags": [
   "Afro",
   "Black",
   "Fade",
   "Oval Face Shape",
   "Short"
  ],
  "prompt": "Men's hairstyle reference: short black hair, in a full afro shape, with a mid fade. Tags: Afro, Black, Fade, Oval Face Shape, Short. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0323",
  "title": "金发长微卷细软挑染发型",
  "category": "长发",
  "tags": [
   "Blonde",
   "Dyed",
   "Fine",
   "Long",
   "Square Face Shape",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: shoulder-length wavy hair with blonde highlights, swept back and to the side, fine soft texture with loose natural waves falling to the shoulders. Tags: Blonde, Dyed, Fine, Long, Square Face Shape, Wavy. The hairstyle's structure, length, fade and layering are clearly visible — a reference for men's character hairstyle design and adaptation."
 },
 {
  "m": "m0325",
  "title": "棕发中长直侧分纹理经典发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Classic",
   "Medium",
   "Rectangle Face Shape",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight brown hair, with a side part, with light texture, a classic style. Tags: Brown, Classic, Medium, Rectangle Face Shape, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0327",
  "title": "黑发卷纹理经典剪裁发型",
  "category": "其他发型",
  "tags": [
   "Black",
   "Classic",
   "Curly",
   "Scissor Cut",
   "Square Face Shape",
   "Texture",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: shoulder-length black curly hair, thick voluminous defined curls falling around the face and down to the shoulders, classic scissor cut. Tags: Black, Classic, Curly, Scissor Cut, Square Face Shape, Texture, Thick, Wavy. The hairstyle's structure, length, fade and layering are clearly visible — a reference for men's character hairstyle design and adaptation."
 },
 {
  "m": "m0329",
  "title": "长微卷中分纹理剪裁发型",
  "category": "长发",
  "tags": [
   "Centre Part",
   "Diamond Face Shape",
   "Long",
   "Scissor Cut",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: long wavy hair, with a centre part, with a scissor-cut finish, with light texture. Tags: Centre Part, Diamond Face Shape, Long, Scissor Cut, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0330",
  "title": "黑发玉米辫辫发浓密发型",
  "category": "其他发型",
  "tags": [
   "Black",
   "Braids",
   "Round Face Shape",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: black hair, in tight cornrows, thick and dense. Tags: Black, Braids, Round Face Shape, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0332",
  "title": "黑发短碎盖爱心刻线高渐变发型",
  "category": "短发",
  "tags": [
   "Black",
   "crop",
   "Fade",
   "Round Face Shape",
   "Short"
  ],
  "prompt": "Men's hairstyle reference: black close crop with a high fade and a short textured top, with a small shaved heart design on the side of the head above the ear. Tags: Black, crop, Fade, Round Face Shape, Short. The hairstyle's structure, length, fade and layering are clearly visible — a reference for men's character hairstyle design and adaptation."
 },
 {
  "m": "m0334",
  "title": "寸头渐变粗硬发型",
  "category": "寸头 Buzz Cut",
  "tags": [
   "Buzz Cut",
   "Coarse",
   "Fade",
   "Oval Face Shape"
  ],
  "prompt": "Men's hairstyle reference: a very short buzz cut, with a fade, coarse. Tags: Buzz Cut, Coarse, Fade, Oval Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0335",
  "title": "金发短纹理发型",
  "category": "短发",
  "tags": [
   "Blonde",
   "Oval Face Shape",
   "Short",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: short blond hair, with light texture. Tags: Blonde, Oval Face Shape, Short, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0337",
  "title": "棕发短纹理刘海迷你狼尾发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Fine",
   "Fringe",
   "Mullet",
   "Oval Face Shape",
   "Short",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: brown mini mullet with a short textured fringe, short sides and a short tail at the back ending just past the nape, fine textured hair. Tags: Brown, Fine, Fringe, Mullet, Oval Face Shape, Short, Texture. The hairstyle's structure, length, fade and layering are clearly visible — a reference for men's character hairstyle design and adaptation."
 },
 {
  "m": "m1235",
  "title": "光头",
  "category": "光头 Shaved Head",
  "tags": [
   "Shaved Head",
   "Square Face Shape"
  ],
  "prompt": "Men's hairstyle reference: a shaved head, very short buzzed hair all over. Tags: Shaved Head, Square Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1236",
  "title": "棕发卷渐变浓密发型",
  "category": "其他发型",
  "tags": [
   "Brown",
   "Curly",
   "Oval Face Shape",
   "Thick",
   "Fade"
  ],
  "prompt": "Men's hairstyle reference: curly brown hair, with a fade, thick and dense. Tags: Brown, Curly, Oval Face Shape, Thick, Fade. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0344",
  "title": "棕发短平头纹理剪裁发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Oval Face Shape",
   "Scissor Cut",
   "Short",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: short brown hair, in a short crew cut, with a scissor-cut finish, with light texture. Tags: Brown, Oval Face Shape, Scissor Cut, Short, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0345",
  "title": "金发短纹理剪裁发型",
  "category": "短发",
  "tags": [
   "Blonde",
   "Oval Face Shape",
   "Scissor Cut",
   "Short",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: short blond hair, with a scissor-cut finish, with light texture. Tags: Blonde, Oval Face Shape, Scissor Cut, Short, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0346",
  "title": "直碎刘海凌乱剪裁发型",
  "category": "其他发型",
  "tags": [
   "Oval Face Shape",
   "Round Face Shape",
   "Scissor Cut",
   "Square Face Shape",
   "Straight",
   "Thin",
   "Thinning"
  ],
  "prompt": "Men's hairstyle reference: straight hair, with a choppy fringe, with a scissor-cut finish, tousled, thinning. Tags: Oval Face Shape, Round Face Shape, Scissor Cut, Square Face Shape, Straight, Thin, Thinning. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0347",
  "title": "棕发短寸头纹理经典发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Buzz Cut",
   "Classic",
   "Short",
   "Square Face Shape",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: brown number-4 buzz cut with clipper-short sides and a longer textured top swept to one side, classic finish. Tags: Brown, Buzz Cut, Classic, Short, Square Face Shape, Texture. The hairstyle's structure, length, fade and layering are clearly visible — a reference for men's character hairstyle design and adaptation."
 },
 {
  "m": "m0348",
  "title": "棕发短纹理发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Rectangle Face Shape",
   "Short",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: short brown hair, with light texture. Tags: Brown, Rectangle Face Shape, Short, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0349",
  "title": "棕发短前梳纹理浓密发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Oval Face Shape",
   "Short",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: light-to-medium brown short hair, heavily textured and brushed forward, thick with a choppy textured fringe line. Tags: Brown, Oval Face Shape, Short, Texture, Thick. The hairstyle's structure, length, fade and layering are clearly visible — a reference for men's character hairstyle design and adaptation."
 },
 {
  "m": "m0351",
  "title": "棕发短微卷纹理浓密发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Curly",
   "Diamond Face Shape",
   "Short",
   "Texture",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: brown short back and sides with a wavy, curly, voluminous textured top full of height and movement. Tags: Brown, Curly, Diamond Face Shape, Short, Texture, Thick, Wavy. The hairstyle's structure, length, fade and layering are clearly visible — a reference for men's character hairstyle design and adaptation."
 },
 {
  "m": "m0352",
  "title": "棕发纹理剪裁浓密发型",
  "category": "其他发型",
  "tags": [
   "Brown",
   "Oval Face Shape",
   "Scissor Cut",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: brown hair, with a scissor-cut finish, thick and dense, with light texture. Tags: Brown, Oval Face Shape, Scissor Cut, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0354",
  "title": "前梳纹理发型",
  "category": "其他发型",
  "tags": [],
  "prompt": "Men's hairstyle reference: short-to-medium brown hair combed forward over the forehead with light texture and short neat sides. Tags: . Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0355",
  "title": "黑发长直浓密发型",
  "category": "长发",
  "tags": [
   "Black",
   "Long",
   "Round Face Shape",
   "Straight",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: long straight black hair, thick and dense. Tags: Black, Long, Round Face Shape, Straight, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0357",
  "title": "棕发刘海纹理经典发型",
  "category": "Fringe 刘海",
  "tags": [
   "Brown",
   "Classic",
   "Fringe",
   "Oval Face Shape",
   "Scissor Cut",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: brown hair, with a fringe falling over the forehead, with a scissor-cut finish, with light texture, a classic style. Tags: Brown, Classic, Fringe, Oval Face Shape, Scissor Cut, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0358",
  "title": "黑发短短刘海碎盖渐变收尾发型",
  "category": "短发",
  "tags": [
   "Black",
   "crop",
   "Fringe",
   "Oval Face Shape",
   "Short",
   "taper",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: black textured crop with a short choppy fringe and tapered sides, neat natural finish. Tags: Black, crop, Fringe, Oval Face Shape, Short, taper, Texture. The hairstyle's structure, length, fade and layering are clearly visible — a reference for men's character hairstyle design and adaptation."
 },
 {
  "m": "m0359",
  "title": "灰发短直平头纹理经典发型",
  "category": "短发",
  "tags": [
   "Classic",
   "Grey",
   "Oval Face Shape",
   "Short",
   "Straight",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: short straight grey hair, in a short crew cut, with light texture, a classic style. Tags: Classic, Grey, Oval Face Shape, Short, Straight, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0361",
  "title": "染发寸头碎盖",
  "category": "寸头 Buzz Cut",
  "tags": [
   "Asian Hair",
   "Buzz Cut",
   "Coloured Hair",
   "crop",
   "Oval Face Shape"
  ],
  "prompt": "Men's hairstyle reference: dyed hair, cut very short all over, in a short textured crop. Tags: Asian Hair, Buzz Cut, Coloured Hair, crop, Oval Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0363",
  "title": "黑发中长直刘海狼尾纹理发型",
  "category": "中长发",
  "tags": [
   "Asian Hair",
   "Black",
   "Fringe",
   "Medium",
   "Mullet",
   "Oval Face Shape",
   "Straight",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight black hair, with a fringe falling over the forehead, with a mullet tail at the back, with light texture. Tags: Asian Hair, Black, Fringe, Medium, Mullet, Oval Face Shape, Straight, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0365",
  "title": "棕发微卷凌乱纹理细软发型",
  "category": "Fringe 刘海",
  "tags": [
   "Brown",
   "Fine",
   "Fringe",
   "Round Face Shape",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: wavy brown hair, with a fringe falling over the forehead, tousled, fine and soft, with light texture. Tags: Brown, Fine, Fringe, Round Face Shape, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0366",
  "title": "棕发短刘海纹理剪裁发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Round Face Shape",
   "Scissor Cut",
   "Short",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: short brown hair, with a short fringe, with a scissor-cut finish, with light texture. Tags: Brown, Round Face Shape, Scissor Cut, Short, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0368",
  "title": "漂白金短后梳飞机头剪裁发型",
  "category": "短发",
  "tags": [
   "Blonde",
   "Dyed",
   "Oval Face Shape",
   "Quiff",
   "Scissor Cut",
   "Short",
   "taper"
  ],
  "prompt": "Men's hairstyle reference: short bleached platinum-blonde hair swept back into a voluminous quiff with height at the front, tapered scissor-cut sides. Tags: Blonde, Dyed, Oval Face Shape, Quiff, Scissor Cut, Short, taper. The hairstyle's structure, length, fade and layering are clearly visible — a reference for men's character hairstyle design and adaptation."
 },
 {
  "m": "m0369",
  "title": "短渐变收尾纹理经典发型",
  "category": "短发",
  "tags": [
   "Classic",
   "Oval Face Shape",
   "Scissor Cut",
   "Short",
   "taper",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: short hair, with a tapered finish, with a scissor-cut finish, with light texture, thick and dense, a classic style. Tags: Classic, Oval Face Shape, Scissor Cut, Short, taper, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0371",
  "title": "红发狼尾",
  "category": "Mullet 狼尾",
  "tags": [
   "Mullet",
   "Red",
   "Round Face Shape"
  ],
  "prompt": "Men's hairstyle reference: red hair, with a mullet tail at the back. Tags: Mullet, Red, Round Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0377",
  "title": "棕发中长卷剪裁发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Curly",
   "Medium",
   "Scissor Cut",
   "Square Face Shape",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length curly brown hair, with a scissor-cut finish. Tags: Brown, Curly, Medium, Scissor Cut, Square Face Shape, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0379",
  "title": "红发中长直长刘海复古经典发型",
  "category": "中长发",
  "tags": [
   "90s Throwback",
   "Classic",
   "Medium",
   "Oval Face Shape",
   "Red",
   "Scissor Cut",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight red hair, with a long fringe, with a scissor-cut finish, a classic style, a 90s throwback style. Tags: 90s Throwback, Classic, Medium, Oval Face Shape, Red, Scissor Cut, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0381",
  "title": "棕发中长直丸子头侧铲浓密发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Medium",
   "Round Face Shape",
   "Straight",
   "Thick",
   "Undercut"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight brown hair, pulled up into a top knot, with shaved sides, thick and dense. Tags: Brown, Medium, Round Face Shape, Straight, Thick, Undercut. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0382",
  "title": "棕发直刘海纹理浓密发型",
  "category": "Fringe 刘海",
  "tags": [
   "Brown",
   "Fringe",
   "Normal",
   "Oval Face Shape",
   "Straight",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: straight brown hair, with a fringe falling over the forehead, thick and dense, with light texture. Tags: Brown, Fringe, Normal, Oval Face Shape, Straight, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0384",
  "title": "黑发寸头经典发型",
  "category": "寸头 Buzz Cut",
  "tags": [
   "Black",
   "Buzz Cut",
   "Classic",
   "Oval Face Shape"
  ],
  "prompt": "Men's hairstyle reference: black hair, cut very short all over, a classic style. Tags: Black, Buzz Cut, Classic, Oval Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0385",
  "title": "中长飞机头细软稀疏发型",
  "category": "中长发",
  "tags": [
   "Fine",
   "Medium",
   "Normal",
   "Quiff",
   "Thin"
  ],
  "prompt": "Men's hairstyle reference: salt-and-pepper greying hair in a medium-length quiff styled up and back to add volume, fine thinning hair texture, natural mature look. Tags: Fine, Medium, Normal, Quiff, Thin. The hairstyle's structure, length, fade and layering are clearly visible — a reference for men's character hairstyle design and adaptation."
 },
 {
  "m": "m0391",
  "title": "短微卷凯撒头纹理剪裁发型",
  "category": "短发",
  "tags": [
   "Fringe",
   "Oval Face Shape",
   "Scissor Cut",
   "Short",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: short wavy hair, in a Caesar cut with a short straight fringe, with a scissor-cut finish, with light texture. Tags: Fringe, Oval Face Shape, Scissor Cut, Short, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0392",
  "title": "金发短微卷狼尾细软柔顺发型",
  "category": "短发",
  "tags": [
   "Blonde",
   "Fine",
   "Short",
   "Mullet",
   "Square Face Shape",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: short soft wavy mullet in blonde — short wavy top and short sides with a short tail at the back ending just below the nape, fine silky texture. Tags: Blonde, Fine, Short, Mullet, Square Face Shape, Wavy. The hairstyle's structure, length, fade and layering are clearly visible — a reference for men's character hairstyle design and adaptation."
 },
 {
  "m": "m0393",
  "title": "短卷法式碎盖渐变发型",
  "category": "短发",
  "tags": [
   "Curly",
   "Fade",
   "French Crop",
   "Normal",
   "Oval Face Shape",
   "Short",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: short curly hair, in a French crop with a short textured fringe, with a fade. Tags: Curly, Fade, French Crop, Normal, Oval Face Shape, Short, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0394",
  "title": "染发中长狼尾",
  "category": "中长发",
  "tags": [
   "Coloured Hair",
   "Dyed",
   "Medium",
   "Mullet",
   "Round Face Shape"
  ],
  "prompt": "Men's hairstyle reference: medium-length mullet in blonde-yellow with pink-dyed tips at the ends, shaggy side-swept fringe and a longer layered back. Tags: Coloured Hair, Dyed, Medium, Mullet, Round Face Shape. The hairstyle's structure, length, fade and layering are clearly visible — a reference for men's character hairstyle design and adaptation."
 },
 {
  "m": "m0396",
  "title": "短平头纹理细软发型",
  "category": "短发",
  "tags": [
   "Fine",
   "Short",
   "Square Face Shape",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: short hair, in a short crew cut, fine and soft, with light texture. Tags: Fine, Short, Square Face Shape, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0398",
  "title": "长直丸子头侧铲细软发型",
  "category": "长发",
  "tags": [
   "Fine",
   "Long",
   "Oval Face Shape",
   "Straight",
   "Thinning",
   "Undercut"
  ],
  "prompt": "Men's hairstyle reference: long straight silver-grey hair pulled back tightly from the face into a topknot man bun, with undercut sides and a fine hair texture. Tags: Fine, Long, Oval Face Shape, Straight, Thinning, Undercut. The hairstyle's structure, length, fade and layering are clearly visible — a reference for men's character hairstyle design and adaptation."
 },
 {
  "m": "m0400",
  "title": "飞机头经典剪裁发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Classic",
   "Fine",
   "Quiff",
   "Round Face Shape",
   "Scissor Cut",
   "Thinning"
  ],
  "prompt": "Men's hairstyle reference: a quiff, with a scissor-cut finish, fine and soft, thinning, a classic style. Tags: Classic, Fine, Quiff, Round Face Shape, Scissor Cut, Thinning. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0402",
  "title": "灰发中长微卷后梳发型",
  "category": "中长发",
  "tags": [
   "Grey",
   "Medium",
   "Normal",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length wavy grey hair, brushed back off the face. Tags: Grey, Medium, Normal, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0403",
  "title": "短侧分渐变收尾经典发型",
  "category": "短发",
  "tags": [
   "Classic",
   "Oval Face Shape",
   "Short",
   "taper",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: light brown-blonde hair with a longer, loose textured top swept to one side and tapered classic short sides, thick healthy hair. Tags: Classic, Oval Face Shape, Short, taper, Thick. The hairstyle's structure, length, fade and layering are clearly visible — a reference for men's character hairstyle design and adaptation."
 },
 {
  "m": "m0404",
  "title": "棕发短帘式刘海中分复古发型",
  "category": "短发",
  "tags": [
   "90s Throwback",
   "Brown",
   "Centre Part",
   "Fringe",
   "Oval Face Shape",
   "Scissor Cut",
   "Short",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: short brown hair, with a curtain fringe parted in the middle, with a centre part, with a scissor-cut finish, thick and dense, a 90s throwback style. Tags: 90s Throwback, Brown, Centre Part, Fringe, Oval Face Shape, Scissor Cut, Short, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0405",
  "title": "非洲卷寸头贴皮渐变纹理发型",
  "category": "寸头 Buzz Cut",
  "tags": [
   "Afro",
   "Buzz Cut",
   "Rectangle Face Shape",
   "Skin Fade",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: textured afro top — longer tight curly afro-textured hair on top with real height and volume, and a clean skin fade on the sides. Tags: Afro, Buzz Cut, Rectangle Face Shape, Skin Fade, Texture. The hairstyle's structure, length, fade and layering are clearly visible — a reference for men's character hairstyle design and adaptation."
 },
 {
  "m": "m0406",
  "title": "中长卷凌乱纹理浓密发型",
  "category": "中长发",
  "tags": [
   "Curly",
   "Fringe",
   "Medium",
   "Oval Face Shape",
   "Texture",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length loose light-brown waves — soft open waves, wavy rather than curly — tousled and messy with natural volume, loose waves falling around the ears with a messy fringe, thick relaxed texture. Tags: Curly, Fringe, Medium, Oval Face Shape, Texture, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1237",
  "title": "黑发直低渐变后梳经典发型",
  "category": "Fade 渐变",
  "tags": [
   "Black",
   "Classic",
   "Fade",
   "Square Face Shape",
   "Straight",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: straight black hair, brushed back off the face, with a low fade, thick and dense, a classic style. Tags: Black, Classic, Fade, Square Face Shape, Straight, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0409",
  "title": "棕发直渐变收尾后梳浓密发型",
  "category": "Taper 渐层",
  "tags": [
   "Brown",
   "Square Face Shape",
   "Straight",
   "taper",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: brown straight hair brushed up and back with no fringe, thick full top, neatly tapered sides and back. Tags: Brown, Square Face Shape, Straight, taper, Thick. The hairstyle's structure, length, fade and layering are clearly visible — a reference for men's character hairstyle design and adaptation."
 },
 {
  "m": "m1238",
  "title": "棕发短直后梳经典发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Classic",
   "Receding",
   "Short",
   "Square Face Shape",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: short straight brown hair, brushed back off the face, a classic style, with a receding hairline. Tags: Brown, Classic, Receding, Short, Square Face Shape, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0413",
  "title": "棕发短直渐变收尾纹理剪裁发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Scissor Cut",
   "Short",
   "Square Face Shape",
   "Straight",
   "taper",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: brown straight hair with a longer textured top swept up and to the side, scissor-cut finish, short tapered sides. Tags: Brown, Scissor Cut, Short, Square Face Shape, Straight, taper, Texture. The hairstyle's structure, length, fade and layering are clearly visible — a reference for men's character hairstyle design and adaptation."
 },
 {
  "m": "m0414",
  "title": "染发短直刘海后梳纹理发型",
  "category": "短发",
  "tags": [
   "Classic",
   "Dyed",
   "Fine",
   "Short",
   "Square Face Shape",
   "Straight",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: short straight fine hair in a natural dyed brown tone, textured short top swept back and up with no forward fringe, classic short sides. Tags: Classic, Dyed, Fine, Short, Square Face Shape, Straight, Texture. The hairstyle's structure, length, fade and layering are clearly visible — a reference for men's character hairstyle design and adaptation."
 },
 {
  "m": "m0415",
  "title": "棕发微卷飞机头经典浓密发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Brown",
   "Classic",
   "Oval Face Shape",
   "Quiff",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: wavy brown hair, brushed up into a quiff, thick and dense, a classic style. Tags: Brown, Classic, Oval Face Shape, Quiff, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0417",
  "title": "黑发非洲卷扭辫纹理经典粗硬发型",
  "category": "Afro 非洲卷",
  "tags": [
   "Afro",
   "Black",
   "Classic",
   "Coarse",
   "Oval Face Shape",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: black coarse afro-textured hair in loose unparted twists with curly ends, no centre parting and no neat braids. Tags: Afro, Black, Classic, Coarse, Oval Face Shape, Texture, Wavy. The hairstyle's structure, length, fade and layering are clearly visible — a reference for men's character hairstyle design and adaptation."
 },
 {
  "m": "m0418",
  "title": "短纹理刘海发型",
  "category": "短发",
  "tags": [
   "Short",
   "Oval Face Shape",
   "Texture",
   "Fringe"
  ],
  "prompt": "Men's hairstyle reference: short textured crop with a short straight fringe, dark brown hair, natural grown-out look. Tags: Short, Oval Face Shape, Texture, Fringe. The hairstyle's structure, length, fade and layering are clearly visible — a reference for men's character hairstyle design and adaptation."
 },
 {
  "m": "m0422",
  "title": "长直浓密发型",
  "category": "长发",
  "tags": [
   "Diamond Face Shape",
   "Long",
   "Straight",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: long straight hair, thick and dense. Tags: Diamond Face Shape, Long, Straight, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0423",
  "title": "直浓密发型",
  "category": "其他发型",
  "tags": [
   "Asian",
   "Rectangle Face Shape",
   "Straight",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: thick straight black hair swept back and up off the forehead, no fringe, full dense top. Tags: Asian, Rectangle Face Shape, Straight, Thick. The hairstyle's structure, length, fade and layering are clearly visible — a reference for men's character hairstyle design and adaptation."
 },
 {
  "m": "m0427",
  "title": "短直刘海狼尾纹理发型",
  "category": "短发",
  "tags": [
   "Fringe",
   "Short",
   "Mullet",
   "Oval Face Shape",
   "Straight",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: short modern mullet with a short straight textured top and a short fringe, tapered short sides, only a minimal short tail at the nape. Tags: Fringe, Short, Mullet, Oval Face Shape, Straight, Texture. The hairstyle's structure, length, fade and layering are clearly visible — a reference for men's character hairstyle design and adaptation."
 },
 {
  "m": "m0429",
  "title": "直大背头侧分经典发型",
  "category": "Side Part 侧分",
  "tags": [
   "Classic",
   "Fine",
   "Long Face Shape",
   "Side Part",
   "Slicked Back",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: straight hair, slicked straight back, with a side part, fine and soft, a classic style. Tags: Classic, Fine, Long Face Shape, Side Part, Slicked Back, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0431",
  "title": "棕发中长直后梳经典细软发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Classic",
   "Fine",
   "Medium",
   "Oval Face Shape",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: fine straight medium-brown hair with a longer top brushed straight back off the forehead, no fringe and no spiky texture, natural full hairline, medium-length sides swept back. Tags: Brown, Classic, Fine, Medium, Oval Face Shape, Straight. The hairstyle's structure, length, fade and layering are clearly visible — a reference for men's character hairstyle design and adaptation."
 },
 {
  "m": "m0432",
  "title": "棕发短直纹理细软发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Fine",
   "Oval Face Shape",
   "Short",
   "Straight",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: fine straight medium-brown hair with a longer spiky textured top swept up, short neat sides. Tags: Brown, Fine, Oval Face Shape, Short, Straight, Texture. The hairstyle's structure, length, fade and layering are clearly visible — a reference for men's character hairstyle design and adaptation."
 },
 {
  "m": "m0434",
  "title": "红发短直飞机头经典细软发型",
  "category": "短发",
  "tags": [
   "Classic",
   "Fine",
   "Quiff",
   "Red",
   "Short",
   "Straight",
   "Triangle Face Shape"
  ],
  "prompt": "Men's hairstyle reference: short straight red hair, brushed up into a quiff, fine and soft, a classic style. Tags: Classic, Fine, Quiff, Red, Short, Straight, Triangle Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0435",
  "title": "中长微卷纹理经典发型",
  "category": "中长发",
  "tags": [
   "Classic",
   "Round Face Shape",
   "Medium",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length light brown hair with auburn tones, loose soft natural waves, longer relaxed finish. Tags: Classic, Round Face Shape, Medium, Texture, Wavy. The hairstyle's structure, length, fade and layering are clearly visible — a reference for men's character hairstyle design and adaptation."
 },
 {
  "m": "m0436",
  "title": "中长飞机头侧分经典发型",
  "category": "中长发",
  "tags": [
   "Asian",
   "Classic",
   "Medium",
   "Quiff",
   "Round Face Shape",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: medium-length hair, brushed up into a quiff, with a side part, thick and dense, a classic style. Tags: Asian, Classic, Medium, Quiff, Round Face Shape, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0437",
  "title": "中长微卷侧分发型",
  "category": "中长发",
  "tags": [
   "Wavy",
   "Medium",
   "Normal",
   "Triangle Face Shape"
  ],
  "prompt": "Men's hairstyle reference: medium-length hair in loose waves, side-swept and combed back — soft open waves with a gentle side sweep and natural volume, brushed back from the forehead; the waves are loose and flowing, not tight curls. Tags: Wavy, Medium, Normal, Triangle Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0438",
  "title": "卷发型",
  "category": "其他发型",
  "tags": [
   "Curly",
   "Normal",
   "Triangle Face Shape"
  ],
  "prompt": "Men's hairstyle reference: medium-length tight curly dark brown hair with full volume, the curls framing the face and falling to just above the shoulders. Tags: Curly, Normal, Triangle Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0439",
  "title": "中长微卷侧分发型",
  "category": "中长发",
  "tags": [
   "Wavy",
   "Medium",
   "Normal",
   "Triangle Face Shape"
  ],
  "prompt": "Men's hairstyle reference: medium-length hair in loose waves, brushed back and side-swept — relaxed open waves combed back away from the forehead with a loose side sweep and medium length on the sides; loose waves only, not tight curls or ringlets. Tags: Wavy, Medium, Normal, Triangle Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0441",
  "title": "棕发中长微卷纹理浓密发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Medium",
   "Oval Face Shape",
   "Texture",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: thick medium-length brown hair in loose waves combed back — dense full hair with soft large open waves swept back from the forehead and clear texture; medium length only, not long, and the waves are loose, not tight curls. Tags: Brown, Medium, Oval Face Shape, Texture, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0444",
  "title": "棕发短直狼尾渐变收尾纹理发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Mullet",
   "Oval Face Shape",
   "Short",
   "taper",
   "Texture",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: short straight medium-brown hair with a spiky textured top, no curl, short tapered sides and a clean short back with no tail. Tags: Brown, Mullet, Oval Face Shape, Short, taper, Texture, Straight. The hairstyle's structure, length, fade and layering are clearly visible — a reference for men's character hairstyle design and adaptation."
 },
 {
  "m": "m0445",
  "title": "卷刘海后梳经典发型",
  "category": "中长发",
  "tags": [
   "Classic",
   "Curly",
   "Fine",
   "Oval Face Shape",
   "Scissor Cut",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length dark brown curly-wavy fine hair, the front fringe brushed back and up off the forehead with the forehead fully exposed, scissor-cut finish. Tags: Classic, Curly, Fine, Oval Face Shape, Scissor Cut, Wavy. The hairstyle's structure, length, fade and layering are clearly visible — a reference for men's character hairstyle design and adaptation."
 },
 {
  "m": "m1239",
  "title": "中长微卷刘海发型",
  "category": "中长发",
  "tags": [
   "Medium",
   "Rectangle Face Shape",
   "Wavy",
   "Fringe"
  ],
  "prompt": "Men's hairstyle reference: medium-length dark brown hair with soft loose waves, a completely full straight hairline with no recession, a soft fringe falling forward over the forehead. Tags: Medium, Rectangle Face Shape, Wavy, Fringe. The hairstyle's structure, length, fade and layering are clearly visible — a reference for men's character hairstyle design and adaptation."
 },
 {
  "m": "m0449",
  "title": "卷飞机头经典剪裁浓密发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Classic",
   "Curly",
   "Quiff",
   "Scissor Cut",
   "Square Face Shape",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: thick wavy dark brown quiff with full volume swept up, a few long wavy strands pulled down over the forehead, scissor-cut classic short sides. Tags: Classic, Curly, Quiff, Scissor Cut, Square Face Shape, Thick, Wavy. The hairstyle's structure, length, fade and layering are clearly visible — a reference for men's character hairstyle design and adaptation."
 },
 {
  "m": "m0450",
  "title": "中长飞机头渐变收尾经典亚裔款发型",
  "category": "中长发",
  "tags": [
   "Asian",
   "Classic",
   "Medium",
   "Quiff",
   "Round Face Shape",
   "taper"
  ],
  "prompt": "Men's hairstyle reference: medium-length hair, brushed up into a quiff, with a tapered finish, an Asian style, a classic style. Tags: Asian, Classic, Medium, Quiff, Round Face Shape, taper. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0451",
  "title": "微卷纹理经典浓密发型",
  "category": "其他发型",
  "tags": [
   "Asian Hair",
   "Classic",
   "Round Face Shape",
   "Texture",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: wavy hair, thick and dense, with light texture, a classic style. Tags: Asian Hair, Classic, Round Face Shape, Texture, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0452",
  "title": "黑发飞机头贴皮渐变细软发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Black",
   "Fade",
   "Fine",
   "Oval Face Shape",
   "Quiff",
   "Skin Fade"
  ],
  "prompt": "Men's hairstyle reference: black hair, brushed up into a quiff, with a skin fade, fine and soft. Tags: Black, Fade, Fine, Oval Face Shape, Quiff, Skin Fade. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0453",
  "title": "长非洲卷高顶粗硬发型",
  "category": "长发",
  "tags": [
   "Afro",
   "Coarse",
   "Curly",
   "High Top",
   "Long",
   "Triangle Face Shape"
  ],
  "prompt": "Men's hairstyle reference: tall high-top afro in black coarse tight curls with a distinctly rounded domed silhouette, tall and round, never flat on top. Tags: Afro, Coarse, Curly, High Top, Long, Triangle Face Shape. The hairstyle's structure, length, fade and layering are clearly visible — a reference for men's character hairstyle design and adaptation."
 },
 {
  "m": "m0454",
  "title": "非洲卷平顶高顶贴皮渐变发型",
  "category": "Afro 非洲卷",
  "tags": [
   "Afro",
   "Fade",
   "Flat Top",
   "High Top",
   "Round Face Shape"
  ],
  "prompt": "Men's hairstyle reference: a full afro, with a high-top shape, with a flat-top shape, with a skin fade. Tags: Afro, Fade, Flat Top, High Top, Round Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0456",
  "title": "卷凌乱经典浓密发型",
  "category": "其他发型",
  "tags": [
   "Asian Hair",
   "Classic",
   "Curly",
   "Round Face Shape",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: curly hair, tousled, thick and dense, a classic style. Tags: Asian Hair, Classic, Curly, Round Face Shape, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0457",
  "title": "中长非洲卷圆顶纹理发型",
  "category": "中长发",
  "tags": [
   "Afro",
   "Medium",
   "Round Face Shape",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: full medium-length afro in black hair with a smooth rounded dome top, soft natural texture, natural hairline with no sharp line-up. Tags: Afro, Medium, Round Face Shape, Texture. The hairstyle's structure, length, fade and layering are clearly visible — a reference for men's character hairstyle design and adaptation."
 },
 {
  "m": "m0458",
  "title": "金发中长直狼尾侧铲中分发型",
  "category": "中长发",
  "tags": [
   "Blonde",
   "Centre Part",
   "Dyed",
   "Fade",
   "Fine",
   "Fringe",
   "Medium",
   "Mullet",
   "Oval Face Shape",
   "Straight",
   "Texture",
   "Undercut"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight dyed blond hair, with a centre part, with a mullet tail at the back, with a fringe falling over the forehead, with shaved sides, with a fade, fine and soft, with light texture. Tags: Blonde, Centre Part, Dyed, Fade, Fine, Fringe, Medium, Mullet, Oval Face Shape, Straight, Texture, Undercut. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0459",
  "title": "黑发中长直飞机头浓密正式款",
  "category": "中长发",
  "tags": [
   "Asian",
   "Black",
   "Medium",
   "Quiff",
   "Straight",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight black hair, brushed up into a quiff, thick and dense, a formal style. Tags: Asian, Black, Medium, Quiff, Straight, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0460",
  "title": "棕发中长飞机头后梳复古经典浓密发型",
  "category": "中长发",
  "tags": [
   "90s Throwback",
   "Brown",
   "Classic",
   "Medium",
   "Oval Face Shape",
   "Quiff",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: medium-length brown hair, brushed up into a quiff, brushed back off the face, thick and dense, a classic style, a 90s throwback style. Tags: 90s Throwback, Brown, Classic, Medium, Oval Face Shape, Quiff, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0461",
  "title": "棕发浓密后梳发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Normal",
   "Triangle Face Shape",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: a full, thick head of medium-length brown hair brushed straight back with natural volume, completely full hairline with no thinning and no recession. Tags: Brown, Normal, Triangle Face Shape, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0462",
  "title": "棕发短飞机头渐变收尾凌乱发型",
  "category": "短发",
  "tags": [
   "Classic",
   "Diamond Face Shape",
   "Brown",
   "Quiff",
   "Scissor Cut",
   "Short",
   "taper",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: a short tousled quiff in dark brown, almost black hair, textured messy top swept up at the front with piecey separation, short tapered scissor-cut sides. Tags: Classic, Diamond Face Shape, Brown, Quiff, Scissor Cut, Short, taper, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0463",
  "title": "金发短非洲卷剪裁挑染发型",
  "category": "短发",
  "tags": [
   "Afro",
   "Blonde",
   "Curly",
   "Dyed",
   "Oval Face Shape",
   "Scissor Cut",
   "Short"
  ],
  "prompt": "Men's hairstyle reference: short curly dyed blond hair, in a full afro shape, with a scissor-cut finish, with highlights. Tags: Afro, Blonde, Curly, Dyed, Oval Face Shape, Scissor Cut, Short. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0464",
  "title": "棕发中长卷发凌乱纹理发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Classic",
   "Oval Face Shape",
   "Texture",
   "Wavy",
   "Curly",
   "Medium"
  ],
  "prompt": "Men's hairstyle reference: medium-length tight curly brown hair, dense well-defined tight curls with generous volume, the curls covering the ears and reaching about jaw length at the sides. Tags: Brown, Classic, Oval Face Shape, Texture, Wavy, Curly, Medium. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0466",
  "title": "黑发非洲卷寸头中渐变经典发型",
  "category": "寸头 Buzz Cut",
  "tags": [
   "Afro",
   "Buzz Cut",
   "Classic",
   "Black",
   "Oval Face Shape"
  ],
  "prompt": "Men's hairstyle reference: a very short afro-textured buzz crop in near-black hair with a mid fade, coarse tight curl texture on the short top and only a slight touch of grey at the temples. Tags: Afro, Buzz Cut, Classic, Black, Oval Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0467",
  "title": "黄绿几何图案漂染短寸头发型",
  "category": "短发",
  "tags": [
   "Buzz Cut",
   "Coloured Hair",
   "Dyed",
   "Round Face Shape",
   "Short"
  ],
  "prompt": "Men's hairstyle reference: a very short bleached buzz cut with a bold geometric colour-block pattern in vivid yellow and bright green dyed across the top and sides of the head. Tags: Buzz Cut, Coloured Hair, Dyed, Round Face Shape, Short. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0469",
  "title": "黑发非洲卷不对称高顶垂须纹理发型",
  "category": "Afro 非洲卷",
  "tags": [
   "Afro",
   "Black",
   "Flat Top",
   "High Top",
   "Oval Face Shape",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: a tall asymmetric high-top afro in black hair, the tall curly top higher on one side than the other, dense afro curls with curly tendrils hanging down at the sides. Tags: Afro, Black, Flat Top, High Top, Oval Face Shape, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0471",
  "title": "棕发中长微卷帘式刘海浓密发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Dyed",
   "Medium",
   "Round Face Shape",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length wavy dyed brown hair, with a curtain fringe parted in the middle, thick and dense. Tags: Brown, Dyed, Medium, Round Face Shape, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0472",
  "title": "卷纹理复古浓密发型",
  "category": "其他发型",
  "tags": [
   "90s Throwback",
   "Curly",
   "Round Face Shape",
   "Texture",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: curly hair, thick and dense, with light texture, a 90s throwback style. Tags: 90s Throwback, Curly, Round Face Shape, Texture, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0473",
  "title": "棕发中长后梳侧铲复古发型",
  "category": "中长发",
  "tags": [
   "90s Throwback",
   "Brown",
   "Medium",
   "Oval Face Shape",
   "Scissor Cut",
   "Undercut"
  ],
  "prompt": "Men's hairstyle reference: medium-length brown curtain hair swept fully back off the face with the forehead completely exposed, the centre-parted curtains brushed back, shorter undercut sides. Tags: 90s Throwback, Brown, Medium, Oval Face Shape, Scissor Cut, Undercut. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0474",
  "title": "棕发中长直后梳发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Grey",
   "Medium",
   "Oval Face Shape",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight brown hair brushed fully back with no parting and no fringe, a touch of grey at the temples, the length reaching only to the collar. Tags: Brown, Grey, Medium, Oval Face Shape, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0475",
  "title": "棕发中长松卷经典剪裁发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Classic",
   "Curly",
   "Oval Face Shape",
   "Scissor Cut",
   "Medium"
  ],
  "prompt": "Men's hairstyle reference: medium-length loose curly brown hair, soft loose curls and waves with generous volume, loose curls falling forward over the forehead, scissor-cut sides around ear length. Tags: Brown, Classic, Curly, Oval Face Shape, Scissor Cut, Medium. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0477",
  "title": "中长卷狼尾纹理细软发型",
  "category": "中长发",
  "tags": [
   "Curly",
   "Fine",
   "Medium",
   "Mullet",
   "Round Face Shape",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: medium-length curly hair, with a mullet tail at the back, fine and soft, with light texture. Tags: Curly, Fine, Medium, Mullet, Round Face Shape, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0478",
  "title": "棕发中长直大背头湿发感经典发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Classic",
   "Medium",
   "Round Face Shape",
   "Scissor Cut",
   "Slicked Back",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight brown hair, slicked straight back, with a scissor-cut finish, with a wet look, a classic style. Tags: Brown, Classic, Medium, Round Face Shape, Scissor Cut, Slicked Back, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0479",
  "title": "金发短碎纹理侧扫发型",
  "category": "短发",
  "tags": [
   "Blonde",
   "Round Face Shape",
   "Short",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: short choppy textured blonde hair, the top combed up and swept to one side with piecey texture, the forehead mostly exposed with no straight flat fringe, short neat sides. Tags: Blonde, Round Face Shape, Short, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1240",
  "title": "金发短纹理经典挑染发型",
  "category": "短发",
  "tags": [
   "Blonde",
   "Classic",
   "Coloured Hair",
   "Dyed",
   "Short",
   "Square Face Shape",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: short dyed blond hair, with highlights, with light texture, a classic style. Tags: Blonde, Classic, Coloured Hair, Dyed, Short, Square Face Shape, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0482",
  "title": "棕发短卷迷你狼尾凌乱纹理发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Curly",
   "Short",
   "Mullet",
   "Oval Face Shape",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: short curly brown hair with only a small short mullet tail at the back, modest volume, soft curls on top and short sides around the ears. Tags: Brown, Curly, Short, Mullet, Oval Face Shape, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0483",
  "title": "红黑染发尖刺飞机头纹理发型",
  "category": "其他发型",
  "tags": [
   "Dyed",
   "Oval Face Shape",
   "Red",
   "Texture",
   "Black"
  ],
  "prompt": "Men's hairstyle reference: a bright red spiky textured quiff, the top hair dyed vivid red and combed up into defined spikes with strong texture, no fringe on the forehead, shorter dark sides. Tags: Dyed, Oval Face Shape, Red, Texture, Black. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0485",
  "title": "棕发中长飞机头渐变收尾经典发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Classic",
   "Medium",
   "Quiff",
   "Round Face Shape",
   "taper"
  ],
  "prompt": "Men's hairstyle reference: medium-length brown hair, brushed up into a quiff, with a tapered finish, a classic style. Tags: Brown, Classic, Medium, Quiff, Round Face Shape, taper. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0486",
  "title": "金发直侧分漂染发型",
  "category": "其他发型",
  "tags": [
   "Blonde",
   "Dyed",
   "Normal",
   "Rectangle Face Shape",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: straight dyed blond hair, with a side part. Tags: Blonde, Dyed, Normal, Rectangle Face Shape, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0487",
  "title": "染发中长侧铲",
  "category": "中长发",
  "tags": [
   "Asian Hair",
   "Dyed",
   "Medium",
   "Oval Face Shape",
   "Undercut"
  ],
  "prompt": "Men's hairstyle reference: a medium-length dyed undercut with the sides clipped very short so both ears are fully exposed, the longer top swept back with clear volume and no fringe, two-tone colour with a dark brown base and a bleached light blonde layer on top. Tags: Asian Hair, Dyed, Medium, Oval Face Shape, Undercut. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0489",
  "title": "棕发长微卷凌乱纹理蓬松发型",
  "category": "长发",
  "tags": [
   "Brown",
   "Long",
   "Oval Face Shape",
   "Texture",
   "Thick",
   "Volume",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: long wavy brown hair, tousled, with strong volume, with light texture, thick and dense. Tags: Brown, Long, Oval Face Shape, Texture, Thick, Volume, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0492",
  "title": "棕发短凌乱纹理上梳经典发型",
  "category": "短发",
  "tags": [
   "Classic",
   "Scissor Cut",
   "Square Face Shape",
   "Texture",
   "Brown",
   "Short"
  ],
  "prompt": "Men's hairstyle reference: short messy textured brown hair, the top swept up with rough tousled texture, the forehead exposed with no fringe hanging down, short scissor-cut sides. Tags: Classic, Scissor Cut, Square Face Shape, Texture, Brown, Short. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0494",
  "title": "棕发短厚刘海凌乱纹理发型",
  "category": "短发",
  "tags": [
   "Fringe",
   "Texture",
   "Triangle Face Shape",
   "Short",
   "Brown"
  ],
  "prompt": "Men's hairstyle reference: short messy brown hair with a thick full fringe falling onto the forehead, a tousled textured top and a short back with no mullet length. Tags: Fringe, Texture, Triangle Face Shape, Short, Brown. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0495",
  "title": "黑发狼尾纹理现代感发型",
  "category": "Mullet 狼尾",
  "tags": [
   "Black",
   "Dyed",
   "Fringe",
   "Mullet",
   "Square Face Shape",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: a modern textured mullet in black hair with soft wavy curls, the top lying soft and flat with gentle waves rather than spikes, a soft fringe at the front hairline and longer wavy hair covering the nape. Tags: Black, Dyed, Fringe, Mullet, Square Face Shape, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0496",
  "title": "直帘式刘海蓬松复古发型",
  "category": "其他发型",
  "tags": [
   "90s Throwback",
   "Classic",
   "Square Face Shape",
   "Straight",
   "Thick",
   "Volume"
  ],
  "prompt": "Men's hairstyle reference: straight hair, with a curtain fringe parted in the middle, with strong volume, thick and dense, a 90s throwback style, a classic style. Tags: 90s Throwback, Classic, Square Face Shape, Straight, Thick, Volume. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0498",
  "title": "卷狼尾凌乱纹理发型",
  "category": "Mullet 狼尾",
  "tags": [
   "Curly",
   "Mullet",
   "Oval Face Shape",
   "Texture",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: curly hair, with a mullet tail at the back, tousled, with light texture, thick and dense. Tags: Curly, Mullet, Oval Face Shape, Texture, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0500",
  "title": "扭辫非洲卷渐变发型",
  "category": "其他发型",
  "tags": [],
  "prompt": "Men's hairstyle reference: an afro-twist hairstyle with a fade — medium-length two-strand afro twists with plenty of volume, loose, fluffy and untamed rather than short and neat, the twists standing out and falling naturally around the top and upper sides, with a clean fade on the lower sides and back. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0501",
  "title": "黑发非洲卷扭辫纹理经典粗硬发型",
  "category": "Afro 非洲卷",
  "tags": [
   "Afro",
   "Black",
   "Classic",
   "Coarse",
   "Curly",
   "Oval Face Shape",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: curly black hair, in a full afro shape, in two-strand twists, coarse, with light texture, a classic style. Tags: Afro, Black, Classic, Coarse, Curly, Oval Face Shape, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0502",
  "title": "棕发长发后梳发型",
  "category": "长发",
  "tags": [
   "Long",
   "Normal",
   "Oval Face Shape",
   "Brown"
  ],
  "prompt": "Men's hairstyle reference: long brown hair grown out long and brushed all the way back off the face, the forehead fully exposed with no parting and no hair falling beside the face, the length sweeping straight back and falling behind the shoulders. Tags: Long, Normal, Oval Face Shape, Brown. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0503",
  "title": "棕发短剪裁渐变收尾发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Short",
   "Square Face Shape",
   "taper",
   "Scissor Cut"
  ],
  "prompt": "Men's hairstyle reference: short brown hair, with a tapered finish, with a scissor-cut finish. Tags: Brown, Short, Square Face Shape, taper, Scissor Cut. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0505",
  "title": "棕发微卷后梳经典剪裁发型",
  "category": "其他发型",
  "tags": [
   "Brown",
   "Classic",
   "Oval Face Shape",
   "Scissor Cut",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: wavy brown hair, brushed back off the face, with a scissor-cut finish, thick and dense, a classic style. Tags: Brown, Classic, Oval Face Shape, Scissor Cut, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0506",
  "title": "棕发直纹理经典剪裁浓密胡须款发型",
  "category": "其他发型",
  "tags": [
   "Beard",
   "Brown",
   "Classic",
   "Oval Face Shape",
   "Scissor Cut",
   "Straight",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: brown classic scissor cut with a longer, thick textured top brushed up with clear volume and height, shorter neat scissor-cut sides, straight texture, worn with a full thick beard. Tags: Beard, Brown, Classic, Oval Face Shape, Scissor Cut, Straight, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0507",
  "title": "棕发短飞机头渐变浓密发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Fade",
   "Quiff",
   "Round Face Shape",
   "Short",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: short brown hair, brushed up into a quiff, with a fade, thick and dense. Tags: Brown, Fade, Quiff, Round Face Shape, Short, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0508",
  "title": "棕发长微卷经典剪裁发型",
  "category": "长发",
  "tags": [
   "Brown",
   "Classic",
   "Long",
   "Round Face Shape",
   "Scissor Cut",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: long wavy brown hair, with a scissor-cut finish, a classic style. Tags: Brown, Classic, Long, Round Face Shape, Scissor Cut, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1242",
  "title": "直刘海纹理浓密发型",
  "category": "Fringe 刘海",
  "tags": [
   "Fringe",
   "Round Face Shape",
   "Straight",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: a short textured crop in brown with a short straight fringe across the forehead, thick choppy texture and short neat sides. Tags: Fringe, Round Face Shape, Straight, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0512",
  "title": "棕发中长后梳经典发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Classic",
   "Diamond Face Shape",
   "Medium"
  ],
  "prompt": "Men's hairstyle reference: medium-length brown hair, brushed back off the face, a classic style. Tags: Brown, Classic, Diamond Face Shape, Medium. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0513",
  "title": "棕发中长微卷纹理发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Medium",
   "Oval Face Shape",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length wavy brown hair, with light texture. Tags: Brown, Medium, Oval Face Shape, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0515",
  "title": "灰发短飞机头后梳纹理发型",
  "category": "短发",
  "tags": [
   "Grey",
   "Normal",
   "Quiff",
   "Round Face Shape",
   "Short",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: short grey hair, brushed up into a quiff, brushed back off the face, with light texture. Tags: Grey, Normal, Quiff, Round Face Shape, Short, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0517",
  "title": "棕发中长微卷发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Medium",
   "Round Face Shape",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length wavy brown hair swept to the side and back with loose natural waves, the ends reaching jaw level. Tags: Brown, Medium, Round Face Shape, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0518",
  "title": "棕发短后梳复古经典浓密发型",
  "category": "短发",
  "tags": [
   "90s Throwback",
   "Brown",
   "Classic",
   "Rectangle Face Shape",
   "Thick",
   "Short"
  ],
  "prompt": "Men's hairstyle reference: short brown hair, brushed back off the face, thick and dense, a classic style, a 90s throwback style. Tags: 90s Throwback, Brown, Classic, Rectangle Face Shape, Thick, Short. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0519",
  "title": "棕发微卷凌乱纹理浓密发型",
  "category": "其他发型",
  "tags": [
   "Brown",
   "Square Face Shape",
   "Texture",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: wavy brown hair, tousled, thick and dense, with light texture. Tags: Brown, Square Face Shape, Texture, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1243",
  "title": "金发短微卷凌乱纹理浓密发型",
  "category": "短发",
  "tags": [
   "Blonde",
   "Dyed",
   "Short",
   "Square Face Shape",
   "Texture",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: short tousled ginger-blonde hair with loose waves — relaxed open waves, not tight curls — thick messy texture with a loose fringe. Tags: Blonde, Dyed, Short, Square Face Shape, Texture, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0523",
  "title": "棕发中长微卷复古发型",
  "category": "中长发",
  "tags": [
   "90s Throwback",
   "Brown",
   "Medium",
   "Rectangle Face Shape",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length wavy brown hair, a 90s throwback style. Tags: 90s Throwback, Brown, Medium, Rectangle Face Shape, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0524",
  "title": "金发长层次剪裁细软发型",
  "category": "长发",
  "tags": [
   "Blonde",
   "Fine",
   "Long",
   "Oval Face Shape",
   "Scissor Cut"
  ],
  "prompt": "Men's hairstyle reference: long blond hair, with a scissor-cut finish, fine and soft, with layered ends. Tags: Blonde, Fine, Long, Oval Face Shape, Scissor Cut. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0526",
  "title": "黑发短寸头低渐变细软发型",
  "category": "短发",
  "tags": [
   "Black",
   "Fade",
   "Fine",
   "Receding",
   "Round Face Shape",
   "Short",
   "Thinning"
  ],
  "prompt": "Men's hairstyle reference: a very short tight black crop hugging the scalp with a low fade, a naturally high hairline, the forehead fully exposed with no fringe, fine hair. Tags: Black, Fade, Fine, Receding, Round Face Shape, Short, Thinning. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1244",
  "title": "棕发短微卷纹理上梳经典剪裁发型",
  "category": "短发",
  "tags": [
   "Classic",
   "Round Face Shape",
   "Scissor Cut",
   "Short",
   "Wavy",
   "Brown"
  ],
  "prompt": "Men's hairstyle reference: a short textured brown scissor cut brushed up on top with light volume, no side part, the hair kept short above the ears, a slight wave in the texture. Tags: Classic, Round Face Shape, Scissor Cut, Short, Wavy, Brown. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0528",
  "title": "棕发短微卷纹理上梳浓密发型",
  "category": "短发",
  "tags": [
   "Classic",
   "Normal",
   "Short",
   "Wavy",
   "Brown",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: thick, dense brown hair with a completely full hairline and no thinning or recession, a short wavy textured top brushed up with healthy volume, a classic cut with short neat sides. Tags: Classic, Normal, Short, Wavy, Brown, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0529",
  "title": "金发极短直碎盖漂染发型",
  "category": "Fringe 刘海",
  "tags": [
   "Blonde",
   "Dyed",
   "Fringe",
   "Round Face Shape",
   "Straight",
   "Short",
   "crop"
  ],
  "prompt": "Men's hairstyle reference: a very short bleached platinum-blonde crop, extremely short choppy texture with a short broken choppy fringe, most of the forehead exposed. Tags: Blonde, Dyed, Fringe, Round Face Shape, Straight, Short, crop. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0531",
  "title": "长纹理发型",
  "category": "长发",
  "tags": [
   "Diamond Face Shape",
   "Long"
  ],
  "prompt": "Men's hairstyle reference: long straight dark brown hair with a centre part, falling straight down past the shoulders with light texture. Tags: Diamond Face Shape, Long. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0532",
  "title": "染发长直中分剪裁漂染发型",
  "category": "长发",
  "tags": [
   "Centre Part",
   "Dyed",
   "Long",
   "Oval Face Shape",
   "Scissor Cut",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: long straight dyed hair, with a centre part, with a scissor-cut finish. Tags: Centre Part, Dyed, Long, Oval Face Shape, Scissor Cut, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0533",
  "title": "棕发长微卷凌乱发型",
  "category": "长发",
  "tags": [
   "Brown",
   "Long",
   "Normal",
   "Oval Face Shape",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: long tousled wavy brown hair with messy natural volume, falling to the shoulders. Tags: Brown, Long, Normal, Oval Face Shape, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0534",
  "title": "蓝绿染发中长非洲卷狼尾莫霍克发型",
  "category": "中长发",
  "tags": [
   "Afro",
   "Coloured Hair",
   "Dyed",
   "Medium",
   "Mullet",
   "Round Face Shape",
   "Short",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: a vivid blue-green teal afro mullet — bright teal colour throughout the hair, a curly afro-textured top with a longer mullet back, the sides shaved short in a skin fade with a shaved line design above the ear. Tags: Afro, Coloured Hair, Dyed, Medium, Mullet, Round Face Shape, Short, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0535",
  "title": "染发长卷发型",
  "category": "长发",
  "tags": [
   "Curly",
   "Dyed",
   "Long",
   "Normal",
   "Oval Face Shape",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: long tight curly hair in dark brown with golden-blonde dyed ends, falling past the shoulders. Tags: Curly, Dyed, Long, Normal, Oval Face Shape, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0536",
  "title": "长微卷丸子头侧铲细软发型",
  "category": "长发",
  "tags": [
   "Fine",
   "Long",
   "Oval Face Shape",
   "Undercut",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: long wavy hair, pulled up into a top knot, with shaved sides, fine and soft. Tags: Fine, Long, Oval Face Shape, Undercut, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0538",
  "title": "光头高发际线发型",
  "category": "其他发型",
  "tags": [
   "Oval Face Shape",
   "Receding"
  ],
  "prompt": "Men's hairstyle reference: a completely shaved bald head with no visible hair on the top or the sides, a smooth clean-shaven scalp and a naturally high forehead line. Tags: Oval Face Shape, Receding. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0540",
  "title": "黑发非洲卷脏辫浓密发型",
  "category": "Afro 非洲卷",
  "tags": [
   "Afro",
   "Black",
   "Curly",
   "Oval Face Shape",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: curly black hair, in a full afro shape, in long dreadlocks, thick and dense. Tags: Afro, Black, Curly, Oval Face Shape, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0541",
  "title": "灰发短直飞机头后梳浓密发型",
  "category": "短发",
  "tags": [
   "Grey",
   "Quiff",
   "Short",
   "Square Face Shape",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: short straight grey hair, brushed up into a quiff, brushed back off the face, thick and dense. Tags: Grey, Quiff, Short, Square Face Shape, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0543",
  "title": "灰发直飞机头侧分中渐变发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Classic",
   "Fade",
   "Grey",
   "Oval Face Shape",
   "Quiff",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: straight grey hair, brushed up into a quiff, with a side part, with a mid fade, a classic style. Tags: Classic, Fade, Grey, Oval Face Shape, Quiff, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0545",
  "title": "短非洲卷渐变收尾纹理发型",
  "category": "短发",
  "tags": [
   "Afro",
   "Oval Face Shape",
   "Short",
   "taper",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: short hair, in a full afro shape, with a tapered finish, with light texture. Tags: Afro, Oval Face Shape, Short, taper, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0546",
  "title": "金发长直中分细软发型",
  "category": "长发",
  "tags": [
   "Blonde",
   "Centre Part",
   "Dyed",
   "Fine",
   "Long",
   "Round Face Shape",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: long straight blonde hair with a centre part, fine texture, worn completely loose and flowing past the shoulders with nothing tied up — no bun and no topknot. Tags: Blonde, Centre Part, Dyed, Fine, Long, Round Face Shape, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0547",
  "title": "中长微卷大背头",
  "category": "中长发",
  "tags": [
   "Medium",
   "Rectangle Face Shape",
   "Slicked Back",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length wavy hair in medium brown slicked straight back off the forehead, gentle waves, the length reaching about the collar at the back. Tags: Medium, Rectangle Face Shape, Slicked Back, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0549",
  "title": "中长卷剪裁发型",
  "category": "中长发",
  "tags": [
   "Curly",
   "Medium",
   "Scissor Cut",
   "Square Face Shape",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length curly hair, with a scissor-cut finish. Tags: Curly, Medium, Scissor Cut, Square Face Shape, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0550",
  "title": "中长卷凌乱纹理发型",
  "category": "中长发",
  "tags": [
   "Curly",
   "Medium",
   "Oval Face Shape",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length tousled curly hair — natural messy curls at collar length with loose tousled texture all over, the curls falling around the ears and forehead; medium length, not shoulder-length long hair. Tags: Curly, Medium, Oval Face Shape, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0552",
  "title": "中长卷中分纹理经典发型",
  "category": "中长发",
  "tags": [
   "Centre Part",
   "Classic",
   "Curly",
   "Medium",
   "Square Face Shape",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length curly hair, with a centre part, with light texture, a classic style. Tags: Centre Part, Classic, Curly, Medium, Square Face Shape, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0553",
  "title": "灰发短直飞机头侧分经典发型",
  "category": "短发",
  "tags": [
   "Classic",
   "Grey",
   "Oval Face Shape",
   "Quiff",
   "Scissor Cut",
   "Short",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: short straight grey hair, brushed up into a quiff, with a side part, with a scissor-cut finish, a classic style. Tags: Classic, Grey, Oval Face Shape, Quiff, Scissor Cut, Short, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0555",
  "title": "灰发短直平头纹理经典发型",
  "category": "短发",
  "tags": [
   "Classic",
   "Grey",
   "Oval Face Shape",
   "Short",
   "Straight",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: short straight grey hair, in a short crew cut, with light texture, a classic style. Tags: Classic, Grey, Oval Face Shape, Short, Straight, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0556",
  "title": "金发中长狼尾飞机头经典发型",
  "category": "中长发",
  "tags": [
   "Blonde",
   "Classic",
   "Fine",
   "Medium",
   "Mullet",
   "Quiff",
   "Round Face Shape"
  ],
  "prompt": "Men's hairstyle reference: medium-length blond hair, brushed up into a quiff, with a mullet tail at the back, fine and soft, a classic style. Tags: Blonde, Classic, Fine, Medium, Mullet, Quiff, Round Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0558",
  "title": "中长微卷侧分纹理剪裁发型",
  "category": "中长发",
  "tags": [
   "Medium",
   "Oval Face Shape",
   "Scissor Cut",
   "Side Part",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length blonde hair with gentle loose waves and a side part, a textured scissor cut with natural movement around the ears. Tags: Medium, Oval Face Shape, Scissor Cut, Side Part, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0559",
  "title": "微卷中分渐变收尾纹理发型",
  "category": "Taper 渐层",
  "tags": [
   "Centre Part",
   "Oval Face Shape",
   "taper",
   "Texture",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: wavy hair, with a centre part, with a tapered finish, with light texture, thick and dense. Tags: Centre Part, Oval Face Shape, taper, Texture, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0561",
  "title": "灰发短卷纹理细软稀疏发型",
  "category": "短发",
  "tags": [
   "Curly",
   "Fine",
   "Grey",
   "Short",
   "Square Face Shape",
   "Texture",
   "Thin",
   "Thinning"
  ],
  "prompt": "Men's hairstyle reference: short curly grey hair, fine and soft, thinning, with light texture. Tags: Curly, Fine, Grey, Short, Square Face Shape, Texture, Thin, Thinning. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0562",
  "title": "棕发直长刘海经典细软发型",
  "category": "其他发型",
  "tags": [
   "Brown",
   "Classic",
   "Fine",
   "Normal",
   "Oval Face Shape",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: straight brown hair, with a long fringe, fine and soft, a classic style. Tags: Brown, Classic, Fine, Normal, Oval Face Shape, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0564",
  "title": "金发短凌乱纹理细软发型",
  "category": "短发",
  "tags": [
   "Blonde",
   "Brown",
   "Fine",
   "Oval Face Shape",
   "Short",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: short blond hair, tousled, fine and soft, with light texture. Tags: Blonde, Brown, Fine, Oval Face Shape, Short, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0565",
  "title": "短直纹理剪裁细软发型",
  "category": "短发",
  "tags": [
   "Fine",
   "Oval Face Shape",
   "Scissor Cut",
   "Short",
   "Straight",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: short straight hair, with a scissor-cut finish, fine and soft, with light texture. Tags: Fine, Oval Face Shape, Scissor Cut, Short, Straight, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0567",
  "title": "黑发短卷渐变收尾凌乱纹理发型",
  "category": "短发",
  "tags": [
   "Black",
   "Curly",
   "Oval Face Shape",
   "Short",
   "taper",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: short curly black hair, with a tapered finish, tousled, with light texture, thick and dense. Tags: Black, Curly, Oval Face Shape, Short, taper, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1245",
  "title": "黑发卷凌乱剪裁发型",
  "category": "短发",
  "tags": [
   "Black",
   "Oval Face Shape",
   "Scissor Cut",
   "Curly"
  ],
  "prompt": "Men's hairstyle reference: black hair with clearly defined curls — obvious springy curls all over, not loose waves — in a tousled messy scissor cut, short-to-medium length with a messy fringe. Tags: Black, Oval Face Shape, Scissor Cut, Curly. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0570",
  "title": "中长微卷后梳经典剪裁发型",
  "category": "中长发",
  "tags": [
   "Classic",
   "Medium",
   "Oval Face Shape",
   "Scissor Cut",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length wavy hair, brushed back off the face, with a scissor-cut finish, a classic style. Tags: Classic, Medium, Oval Face Shape, Scissor Cut, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1246",
  "title": "黑发飞机头渐变收尾纹理发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Black",
   "Quiff",
   "Rectangle Face Shape",
   "taper",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: black hair in a smooth quiff combed cleanly back — the top lies smooth and flat, swept backwards with a gentle front lift and no spiky strands — with a neat taper finish on the sides and back. Tags: Black, Quiff, Rectangle Face Shape, taper, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0573",
  "title": "棕发直凌乱纹理浓密发型",
  "category": "其他发型",
  "tags": [
   "Brown",
   "Square Face Shape",
   "Straight",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: straight brown hair, tousled, thick and dense, with light texture. Tags: Brown, Square Face Shape, Straight, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0575",
  "title": "棕发中长微卷狼尾侧分凌乱发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Medium",
   "Mullet",
   "Oval Face Shape",
   "Scissor Cut",
   "Side Part",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length wavy brown hair, with a side part, with a mullet tail at the back, with a scissor-cut finish, tousled. Tags: Brown, Medium, Mullet, Oval Face Shape, Scissor Cut, Side Part, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0576",
  "title": "短卷发型",
  "category": "短发",
  "tags": [
   "Curly",
   "Oval Face Shape",
   "Short"
  ],
  "prompt": "Men's hairstyle reference: short curly hair with length on top — clear curls kept on the top of the head with short neatly trimmed sides; the hair ends above the ears, not past the ears and not chin-length. Tags: Curly, Oval Face Shape, Short. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0577",
  "title": "中长微卷浓密发型",
  "category": "中长发",
  "tags": [
   "Medium",
   "Rectangle Face Shape",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length wavy hair, thick and dense. Tags: Medium, Rectangle Face Shape, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1247",
  "title": "棕发长卷经典剪裁发型",
  "category": "长发",
  "tags": [
   "Brown",
   "Classic",
   "Curly",
   "Long",
   "Oval Face Shape",
   "Scissor Cut",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: long curly brown hair, with a scissor-cut finish, a classic style. Tags: Brown, Classic, Curly, Long, Oval Face Shape, Scissor Cut, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0579",
  "title": "棕发微卷飞机头中渐变经典发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Brown",
   "Classic",
   "Fade",
   "Oval Face Shape",
   "Quiff",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: wavy brown hair, brushed up into a quiff, with a mid fade, a classic style. Tags: Brown, Classic, Fade, Oval Face Shape, Quiff, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0581",
  "title": "棕发短飞机头纹理经典发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Classic",
   "Oval Face Shape",
   "Quiff",
   "Short",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: short brown hair, brushed up into a quiff, with light texture, a classic style. Tags: Brown, Classic, Oval Face Shape, Quiff, Short, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0582",
  "title": "黑发中长直帘式刘海复古发型",
  "category": "中长发",
  "tags": [
   "90s Throwback",
   "Black",
   "Diamond Face Shape",
   "Medium",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: black straight medium-length hair in a retro 1990s curtain cut — a centre part with straight curtain fringe falling to both sides of the forehead, straight texture with no waves and no curls, medium length covering the ears and reaching the collar at the back, natural black colour throughout. Tags: 90s Throwback, Black, Diamond Face Shape, Medium, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0583",
  "title": "棕发中长直侧分浓密发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Medium",
   "Straight",
   "Thick",
   "Triangle Face Shape"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight brown hair, with a side part, thick and dense. Tags: Brown, Medium, Straight, Thick, Triangle Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0584",
  "title": "中长非洲卷玉米辫辫发贴皮渐变发型",
  "category": "中长发",
  "tags": [
   "Afro",
   "Braids",
   "Coarse",
   "Medium",
   "Oval Face Shape",
   "Skin Fade"
  ],
  "prompt": "Men's hairstyle reference: medium-length hair, in a full afro shape, in tight cornrows, with a skin fade, coarse. Tags: Afro, Braids, Coarse, Medium, Oval Face Shape, Skin Fade. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0585",
  "title": "黑发非洲卷扭辫辫发渐变发型",
  "category": "Afro 非洲卷",
  "tags": [
   "Afro",
   "Black",
   "Braids",
   "Fade",
   "Rectangle Face Shape",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: black hair, in a full afro shape, in two-strand twists, with a fade, with light texture. Tags: Afro, Black, Braids, Fade, Rectangle Face Shape, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0586",
  "title": "黑发非洲卷纹理剪裁发型",
  "category": "Afro 非洲卷",
  "tags": [
   "Afro",
   "Black",
   "Oval Face Shape",
   "Scissor Cut",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: a short, compact small afro in natural black — tight afro-textured curls cropped short and kept close to the scalp, low in volume with a neat rounded outline and a textured scissor-cut finish; a short close-fitting afro, not a large puffy afro. Tags: Afro, Black, Oval Face Shape, Scissor Cut, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0588",
  "title": "直飞机头经典浓密发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Classic",
   "Quiff",
   "Round Face Shape",
   "Straight",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: straight hair, brushed up into a quiff, thick and dense, a classic style. Tags: Classic, Quiff, Round Face Shape, Straight, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0589",
  "title": "黑发短非洲卷寸头低渐变纹理发型",
  "category": "短发",
  "tags": [
   "Afro",
   "Black",
   "Buzz Cut",
   "Oval Face Shape",
   "Short",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: short black hair, in a full afro shape, cut very short all over, with a low fade, with light texture. Tags: Afro, Black, Buzz Cut, Oval Face Shape, Short, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1248",
  "title": "棕发长卷帘式刘海复古剪裁发型",
  "category": "长发",
  "tags": [
   "90s Throwback",
   "Brown",
   "Curly",
   "Long",
   "Round Face Shape",
   "Scissor Cut",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: long curly brown hair, with a curtain fringe parted in the middle, with a scissor-cut finish, thick and dense, a 90s throwback style. Tags: 90s Throwback, Brown, Curly, Long, Round Face Shape, Scissor Cut, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0592",
  "title": "棕发渐变收尾复古经典发型",
  "category": "Taper 渐层",
  "tags": [
   "90s Throwback",
   "Brown",
   "Classic",
   "Diamond Face Shape",
   "taper"
  ],
  "prompt": "Men's hairstyle reference: a brown grown-out 1990s taper cut — the top left long and full, brushed up and back with clear height and volume and a messy tousled texture, nothing flat or neatly combed, tapered shorter sides, medium brown colour, retro classic feel. Tags: 90s Throwback, Brown, Classic, Diamond Face Shape, taper. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0593",
  "title": "棕发中长微卷蘑菇盖凌乱剪裁发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Dyed",
   "Fine",
   "Medium",
   "mop top",
   "Round Face Shape",
   "Scissor Cut",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length wavy dyed brown hair, in a rounded mushroom cut, in a mop-top cut, with a scissor-cut finish, tousled, fine and soft. Tags: Brown, Dyed, Fine, Medium, mop top, Round Face Shape, Scissor Cut, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0594",
  "title": "灰发中长刺头凌乱纹理发型",
  "category": "中长发",
  "tags": [
   "Classic",
   "Grey",
   "Medium",
   "Quiff",
   "Rectangle Face Shape",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: medium-length grey hair in a spiky messy style — the top stands up in fluffy tousled spikes pointing upward with strong texture and volume, not smooth and not slicked back, shorter sides, full silver-grey colour. Tags: Classic, Grey, Medium, Quiff, Rectangle Face Shape, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0595",
  "title": "黑发直飞机头侧分经典发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Classic",
   "Black",
   "Quiff",
   "Round Face Shape",
   "Scissor Cut",
   "Straight",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: a classic straight quiff with a clean side part — thick hair in deep dark brown to black, brushed up and over from the side part, straight texture, neat scissor-cut sides; the only grey is a subtle touch at the temples and sideburns, the hair is not grey overall. Tags: Classic, Black, Quiff, Round Face Shape, Scissor Cut, Straight, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0596",
  "title": "棕发直飞机头大背头细软发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Brown",
   "Fine",
   "Oval Face Shape",
   "Quiff",
   "Slicked Back",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: straight brown hair, brushed up into a quiff, slicked straight back, fine and soft. Tags: Brown, Fine, Oval Face Shape, Quiff, Slicked Back, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0598",
  "title": "金发飞机头纹理发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Blonde",
   "Dyed",
   "Oval Face Shape",
   "Quiff",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: dyed blond hair, brushed up into a quiff, with light texture. Tags: Blonde, Dyed, Oval Face Shape, Quiff, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0600",
  "title": "棕发短卷侧分渐变收尾纹理发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Curly",
   "Oval Face Shape",
   "Scissor Cut",
   "Short",
   "taper",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: short curly brown hair, with a side part, with a tapered finish, with a scissor-cut finish, with light texture. Tags: Brown, Curly, Oval Face Shape, Scissor Cut, Short, taper, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0601",
  "title": "金发长卷后梳漂染发型",
  "category": "长发",
  "tags": [
   "Beard",
   "Blonde",
   "Coloured Hair",
   "Curly",
   "Dyed",
   "Long",
   "Round Face Shape"
  ],
  "prompt": "Men's hairstyle reference: long curly dyed blond hair, brushed back off the face, worn with a beard. Tags: Beard, Blonde, Coloured Hair, Curly, Dyed, Long, Round Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0603",
  "title": "棕发微卷侧分经典浓密发型",
  "category": "其他发型",
  "tags": [
   "Brown",
   "Classic",
   "Rectangle Face Shape",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: wavy brown hair, with a side part, thick and dense, a classic style. Tags: Brown, Classic, Rectangle Face Shape, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0605",
  "title": "棕发中长直大背头柔顺发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Medium",
   "Oval Face Shape",
   "Slicked Back",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight brown hair, slicked straight back, smooth and sleek. Tags: Brown, Medium, Oval Face Shape, Slicked Back, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0606",
  "title": "棕发直侧分纹理剪裁发型",
  "category": "其他发型",
  "tags": [
   "Brown",
   "Oval Face Shape",
   "Scissor Cut",
   "Straight",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: straight brown hair, with a side part, with a scissor-cut finish, with light texture, thick and dense. Tags: Brown, Oval Face Shape, Scissor Cut, Straight, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0608",
  "title": "棕发短直大背头湿发感经典发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Classic",
   "Oval Face Shape",
   "Scissor Cut",
   "Short",
   "Slicked Back",
   "Straight",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: short straight brown hair, slicked straight back, with a scissor-cut finish, with a wet look, thick and dense, a classic style. Tags: Brown, Classic, Oval Face Shape, Scissor Cut, Short, Slicked Back, Straight, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0609",
  "title": "短直飞机头经典浓密发型",
  "category": "短发",
  "tags": [
   "Classic",
   "Quiff",
   "Round Face Shape",
   "Short",
   "Straight",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: short straight hair, brushed up into a quiff, thick and dense, a classic style. Tags: Classic, Quiff, Round Face Shape, Short, Straight, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0610",
  "title": "棕发中长微卷狼尾凌乱纹理发型",
  "category": "中长发",
  "tags": [
   "Fringe",
   "Mullet",
   "Square Face Shape",
   "Texture",
   "Brown",
   "Medium",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: a medium-length brown mullet with a fringe — medium brown colour throughout with no blonde and no highlights, soft wavy texture with a messy tousled finish, a fringe falling over the forehead, shorter top and sides with clearly longer hair at the back falling toward the collar. Tags: Fringe, Mullet, Square Face Shape, Texture, Brown, Medium, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0612",
  "title": "棕发短微卷刘海凯撒头纹理发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Fine",
   "Fringe",
   "Oval Face Shape",
   "Short",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: short wavy brown hair, in a Caesar cut with a short straight fringe, with light texture, fine and soft. Tags: Brown, Fine, Fringe, Oval Face Shape, Short, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0613",
  "title": "灰发短寸头经典发型",
  "category": "短发",
  "tags": [
   "Grey",
   "Buzz Cut",
   "Classic",
   "Oval Face Shape",
   "Short"
  ],
  "prompt": "Men's hairstyle reference: a classic buzz cut in grey — extremely short clipped hair, grey-silver stubble with the scalp showing through; the colour is grey-silver, not brown. Tags: Grey, Buzz Cut, Classic, Oval Face Shape, Short. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0614",
  "title": "黑发中长直断层高渐变发型",
  "category": "中长发",
  "tags": [
   "Black",
   "Fade",
   "Grey",
   "Medium",
   "Normal",
   "Oval Face Shape",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight black hair, with a high fade, with a disconnected cut. Tags: Black, Fade, Grey, Medium, Normal, Oval Face Shape, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0615",
  "title": "中长微卷飞机头纹理浓密发型",
  "category": "中长发",
  "tags": [
   "Medium",
   "Quiff",
   "Square Face Shape",
   "Texture",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length wavy hair, brushed up into a quiff, thick and dense, with light texture. Tags: Medium, Quiff, Square Face Shape, Texture, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0617",
  "title": "直飞机头渐变收尾发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Fade",
   "Normal",
   "Quiff",
   "Rectangle Face Shape",
   "Straight",
   "taper"
  ],
  "prompt": "Men's hairstyle reference: straight hair, brushed up into a quiff, with a tapered finish, with a fade. Tags: Fade, Normal, Quiff, Rectangle Face Shape, Straight, taper. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0618",
  "title": "直长刘海侧分经典发型",
  "category": "Fringe 刘海",
  "tags": [
   "Classic",
   "Fine",
   "Fringe",
   "Round Face Shape",
   "Side Part",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: a classic cut in light brown with a grey-blonde tone — a long straight fringe falling across the forehead from a side part, fine straight texture, neat medium-short sides; the hair colour is light brown / grey-blonde, not black. Tags: Classic, Fine, Fringe, Round Face Shape, Side Part, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0620",
  "title": "中长卷纹理经典剪裁发型",
  "category": "中长发",
  "tags": [
   "Classic",
   "Curly",
   "Medium",
   "Oval Face Shape",
   "Scissor Cut",
   "Texture",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length curly hair, with a scissor-cut finish, with light texture, thick and dense, a classic style. Tags: Classic, Curly, Medium, Oval Face Shape, Scissor Cut, Texture, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0622",
  "title": "中长卷后梳凌乱纹理发型",
  "category": "中长发",
  "tags": [
   "Curly",
   "Medium",
   "Round Face Shape",
   "Scissor Cut",
   "Texture",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length curly hair, brushed back off the face, with a scissor-cut finish, tousled, with light texture, thick and dense. Tags: Curly, Medium, Round Face Shape, Scissor Cut, Texture, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0623",
  "title": "棕发短卷纹理细软发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Curly",
   "Fine",
   "Oval Face Shape",
   "Short",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: short curly brown hair, fine and soft, with light texture. Tags: Brown, Curly, Fine, Oval Face Shape, Short, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1249",
  "title": "棕发微卷侧分经典浓密发型",
  "category": "其他发型",
  "tags": [
   "Brown",
   "Classic",
   "Diamond Face Shape",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: wavy brown hair, with a side part, thick and dense, a classic style. Tags: Brown, Classic, Diamond Face Shape, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0626",
  "title": "卷渐变收尾纹理经典发型",
  "category": "Taper 渐层",
  "tags": [
   "Classic",
   "Curly",
   "Oval Face Shape",
   "taper",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: curly hair, with a tapered finish, with light texture, a classic style. Tags: Classic, Curly, Oval Face Shape, taper, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0627",
  "title": "中长卷纹理细软发型",
  "category": "中长发",
  "tags": [
   "Curly",
   "Fine",
   "Medium",
   "Oval Face Shape",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length curly hair, fine and soft, with light texture. Tags: Curly, Fine, Medium, Oval Face Shape, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0629",
  "title": "卷经典剪裁细软发型",
  "category": "其他发型",
  "tags": [
   "Classic",
   "Curly",
   "Fine",
   "Round Face Shape",
   "Scissor Cut",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: curly hair, with a scissor-cut finish, fine and soft, a classic style. Tags: Classic, Curly, Fine, Round Face Shape, Scissor Cut, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0630",
  "title": "棕发卷后梳纹理细软发型",
  "category": "其他发型",
  "tags": [
   "Beard",
   "Brown",
   "Curly",
   "Fine",
   "Round Face Shape",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: curly brown hair, brushed back off the face, fine and soft, with light texture, worn with a beard. Tags: Beard, Brown, Curly, Fine, Round Face Shape, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0632",
  "title": "灰发短微卷渐变收尾后梳纹理发型",
  "category": "短发",
  "tags": [
   "Grey",
   "Round Face Shape",
   "Short",
   "taper",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: short grey hair softly wavy and swept back — gentle loose waves brushed back off the forehead, wavy texture that is not curly and has no tight curls, short length with a tapered finish at the sides and back, textured natural grey colour. Tags: Grey, Round Face Shape, Short, taper, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0633",
  "title": "非洲卷渐变收尾剪裁浓密发型",
  "category": "Afro 非洲卷",
  "tags": [
   "Afro",
   "Oval Face Shape",
   "Scissor Cut",
   "taper",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: a short cropped afro with a low taper — tight afro-textured curls cut short and close to the head in a compact neat shape with low overall volume, not a large full rounded afro, thick density, scissor-cut finish, the sides finished with a low taper. Tags: Afro, Oval Face Shape, Scissor Cut, taper, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0635",
  "title": "中长微卷稀疏发型",
  "category": "中长发",
  "tags": [
   "Medium",
   "Oval Face Shape",
   "Thinning",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length wavy grey-brown hair, thinning at the crown with a receding hairline, swept back off the forehead. Tags: Medium, Oval Face Shape, Thinning, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0637",
  "title": "棕发中长大背头美人尖细软发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Fine",
   "Medium",
   "Receding",
   "Round Face Shape",
   "Slicked Back",
   "Thinning",
   "Widow's Peak"
  ],
  "prompt": "Men's hairstyle reference: medium-length brown hair, slicked straight back, with a widow's peak, fine and soft, thinning, with a receding hairline. Tags: Brown, Fine, Medium, Receding, Round Face Shape, Slicked Back, Thinning, Widow's Peak. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0638",
  "title": "黑发中长直纹理发型",
  "category": "中长发",
  "tags": [
   "Asian",
   "Black",
   "Medium",
   "Round Face Shape",
   "Straight",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight black hair, with light texture. Tags: Asian, Black, Medium, Round Face Shape, Straight, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0639",
  "title": "黑发短直短刘海凯撒头碎盖",
  "category": "短发",
  "tags": [
   "Black",
   "crop",
   "Fade",
   "Fringe",
   "Oval Face Shape",
   "Short",
   "Straight",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: short straight black hair, in a Caesar cut with a short straight fringe, in a short textured crop, with a fade, thick and dense. Tags: Black, crop, Fade, Fringe, Oval Face Shape, Short, Straight, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0641",
  "title": "中长卷纹理细软发型",
  "category": "中长发",
  "tags": [
   "Curly",
   "Fine",
   "Medium",
   "Square Face Shape",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length curly hair, fine and soft, with light texture. Tags: Curly, Fine, Medium, Square Face Shape, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0642",
  "title": "金发碎刘海凯撒头碎盖",
  "category": "Crop 短碎盖",
  "tags": [
   "Blonde",
   "crop",
   "Fine",
   "Fringe",
   "Oval Face Shape"
  ],
  "prompt": "Men's hairstyle reference: blond hair, with a choppy fringe, in a Caesar cut with a short straight fringe, in a short textured crop, fine and soft. Tags: Blonde, crop, Fine, Fringe, Oval Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0644",
  "title": "棕发短寸头渐变发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Buzz Cut",
   "Fade",
   "Oval Face Shape",
   "Short"
  ],
  "prompt": "Men's hairstyle reference: a very short buzz cut in light brown — evenly clipped short buzz length on top, light brown colour throughout, not platinum blonde and not bleached, with a clean fade on the sides and back. Tags: Brown, Buzz Cut, Fade, Oval Face Shape, Short. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0646",
  "title": "中长直飞机头美人尖纹理发型",
  "category": "中长发",
  "tags": [
   "Medium",
   "Normal",
   "Quiff",
   "Straight",
   "Triangle Face Shape",
   "Widow's Peak"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight hair, brushed up into a quiff, with a widow's peak, with light texture. Tags: Medium, Normal, Quiff, Straight, Triangle Face Shape, Widow's Peak. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0647",
  "title": "黑发飞机头美人尖稀疏发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Black",
   "Oval Face Shape",
   "Quiff",
   "Thinning",
   "Widow's Peak"
  ],
  "prompt": "Men's hairstyle reference: black hair, brushed up into a quiff, with a widow's peak, thinning. Tags: Black, Oval Face Shape, Quiff, Thinning, Widow's Peak. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0648",
  "title": "棕发短直美人尖渐变收尾纹理发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Fine",
   "Oval Face Shape",
   "Short",
   "Straight",
   "taper",
   "Texture",
   "Thinning",
   "Widow's Peak"
  ],
  "prompt": "Men's hairstyle reference: short straight brown hair, with a widow's peak, with a tapered finish, with light texture, fine and soft, thinning. Tags: Brown, Fine, Oval Face Shape, Short, Straight, taper, Texture, Thinning, Widow's Peak. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0649",
  "title": "棕发短飞机头渐变发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Fade",
   "Normal",
   "Oval Face Shape",
   "Quiff",
   "Short"
  ],
  "prompt": "Men's hairstyle reference: short brown hair, brushed up into a quiff, with a fade. Tags: Brown, Fade, Normal, Oval Face Shape, Quiff, Short. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0650",
  "title": "棕发中长直刘海复古细软发型",
  "category": "中长发",
  "tags": [
   "90s Throwback",
   "Brown",
   "Fine",
   "Fringe",
   "Medium",
   "Square Face Shape",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight brown hair, with a fringe falling over the forehead, fine and soft, a 90s throwback style. Tags: 90s Throwback, Brown, Fine, Fringe, Medium, Square Face Shape, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0652",
  "title": "漂白金短寸头纹理发型",
  "category": "寸头 Buzz Cut",
  "tags": [
   "Blonde",
   "Buzz Cut",
   "Dyed",
   "Oval Face Shape",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: short dyed blond hair, cut very short all over, with light texture. Tags: Blonde, Buzz Cut, Dyed, Oval Face Shape, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0653",
  "title": "直飞机头侧分经典浓密亚裔款发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Asian Hair",
   "Classic",
   "Quiff",
   "Round Face Shape",
   "Side Part",
   "Straight",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: straight hair, brushed up into a quiff, with a side part, thick and dense, an Asian style, a classic style. Tags: Asian Hair, Classic, Quiff, Round Face Shape, Side Part, Straight, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0655",
  "title": "长微卷中分经典剪裁发型",
  "category": "长发",
  "tags": [
   "Classic",
   "Fine",
   "Long",
   "Oval Face Shape",
   "Scissor Cut",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: long wavy hair, with a centre part, with a scissor-cut finish, fine and soft, a classic style. Tags: Classic, Fine, Long, Oval Face Shape, Scissor Cut, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0657",
  "title": "长直中分后梳粗硬发型",
  "category": "长发",
  "tags": [
   "Coarse",
   "Long",
   "Normal",
   "Oval Face Shape",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: long straight hair, brushed back off the face, with a centre part, coarse. Tags: Coarse, Long, Normal, Oval Face Shape, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0658",
  "title": "黑发非洲卷",
  "category": "Afro 非洲卷",
  "tags": [
   "Afro",
   "Black",
   "Curly",
   "Square Face Shape"
  ],
  "prompt": "Men's hairstyle reference: curly black hair, in a full afro shape. Tags: Afro, Black, Curly, Square Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0661",
  "title": "黑发中长直帘式刘海中分复古发型",
  "category": "中长发",
  "tags": [
   "90s Throwback",
   "Black",
   "Centre Part",
   "Medium",
   "Oval Face Shape",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight black hair, with a curtain fringe parted in the middle, with a centre part, a 90s throwback style. Tags: 90s Throwback, Black, Centre Part, Medium, Oval Face Shape, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0662",
  "title": "棕发长刘海复古经典发型",
  "category": "Fringe 刘海",
  "tags": [
   "90s Throwback",
   "Brown",
   "Classic",
   "Fine",
   "Fringe",
   "Scissor Cut",
   "Square Face Shape"
  ],
  "prompt": "Men's hairstyle reference: brown hair, with a long fringe, with a scissor-cut finish, fine and soft, a classic style, a 90s throwback style. Tags: 90s Throwback, Brown, Classic, Fine, Fringe, Scissor Cut, Square Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0663",
  "title": "棕发直刘海侧分细软发型",
  "category": "Fringe 刘海",
  "tags": [
   "Brown",
   "Fine",
   "Fringe",
   "Oval Face Shape",
   "Side Part",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: straight brown hair, with a side part, with a fringe falling over the forehead, fine and soft. Tags: Brown, Fine, Fringe, Oval Face Shape, Side Part, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1250",
  "title": "灰发短法式碎盖低渐变纹理发型",
  "category": "短发",
  "tags": [
   "Beard",
   "Fade",
   "French Crop",
   "Grey",
   "Round Face Shape",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: a very short grey crop with a low fade — a very short textured French crop on top with a short straight fringe line, salt-and-pepper grey colour, low fade on the sides, short neat texture, worn with a short beard. Tags: Beard, Fade, French Crop, Grey, Round Face Shape, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0667",
  "title": "棕发短直纹理浓密发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Round Face Shape",
   "Short",
   "Straight",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: a short textured tapered cut in light brown — short length on top with piecey straight texture and thick density, tapered shorter sides and back, natural light brown colour, not ginger and not red. Tags: Brown, Round Face Shape, Short, Straight, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0668",
  "title": "直飞机头凌乱纹理发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Quiff",
   "Round Face Shape",
   "Straight",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: straight hair, brushed up into a quiff, tousled, with light texture. Tags: Quiff, Round Face Shape, Straight, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0669",
  "title": "红发短微卷纹理经典浓密发型",
  "category": "短发",
  "tags": [
   "Classic",
   "Red",
   "Round Face Shape",
   "Short",
   "Wavy",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: short wavy red hair, thick and dense, with light texture, a classic style. Tags: Classic, Red, Round Face Shape, Short, Wavy, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0670",
  "title": "棕发中长微卷渐变收尾经典发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Classic",
   "Medium",
   "Round Face Shape",
   "taper",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length brown hair in a classic tapered cut with loose waves — soft open wavy texture, loose waves rather than curls, medium length falling around the ears, a tapered finish at the sides and back, natural brown colour, classic groomed shape. Tags: Brown, Classic, Medium, Round Face Shape, taper, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0671",
  "title": "微卷飞机头纹理经典发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Classic",
   "Quiff",
   "Scissor Cut",
   "Square Face Shape",
   "Texture",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: wavy hair, brushed up into a quiff, with a scissor-cut finish, with light texture, thick and dense, a classic style. Tags: Classic, Quiff, Scissor Cut, Square Face Shape, Texture, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0673",
  "title": "黑发长脏辫侧铲",
  "category": "长发",
  "tags": [
   "Black",
   "Long",
   "Round Face Shape"
  ],
  "prompt": "Men's hairstyle reference: long black hair, in long dreadlocks, with shaved sides. Tags: Black, Long, Round Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0675",
  "title": "中长飞机头经典剪裁浓密亚裔款发型",
  "category": "中长发",
  "tags": [
   "Asian",
   "Asian Hair",
   "Classic",
   "Medium",
   "Quiff",
   "Scissor Cut",
   "Square Face Shape",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: medium-length hair, brushed up into a quiff, with a scissor-cut finish, thick and dense, an Asian style, a classic style. Tags: Asian, Asian Hair, Classic, Medium, Quiff, Scissor Cut, Square Face Shape, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0676",
  "title": "金发长中分纹理复古发型",
  "category": "长发",
  "tags": [
   "90s Throwback",
   "Blonde",
   "Fine",
   "Long",
   "Oval Face Shape",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: long blond hair, with a centre part, with light texture, fine and soft, a 90s throwback style. Tags: 90s Throwback, Blonde, Fine, Long, Oval Face Shape, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0677",
  "title": "红发非洲卷纹理浓密发型",
  "category": "Afro 非洲卷",
  "tags": [
   "Afro",
   "Dyed",
   "Red",
   "Square Face Shape",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: dyed red hair, in a full afro shape, thick and dense, with light texture. Tags: Afro, Dyed, Red, Square Face Shape, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0679",
  "title": "棕发短卷浓密发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Curly",
   "Diamond Face Shape",
   "Dyed",
   "Short",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: short curly dyed brown hair, thick and dense. Tags: Brown, Curly, Diamond Face Shape, Dyed, Short, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0680",
  "title": "短卷渐变收尾纹理经典发型",
  "category": "短发",
  "tags": [
   "Classic",
   "Curly",
   "Oval Face Shape",
   "Short",
   "taper",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: short curly hair, with a tapered finish, with light texture, a classic style. Tags: Classic, Curly, Oval Face Shape, Short, taper, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0681",
  "title": "黑发中长卷狼尾纹理发型",
  "category": "中长发",
  "tags": [
   "Black",
   "Curly",
   "Dyed",
   "Medium",
   "Mullet",
   "Oval Face Shape",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length curly dyed black hair, with a mullet tail at the back, with light texture. Tags: Black, Curly, Dyed, Medium, Mullet, Oval Face Shape, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0683",
  "title": "棕发中长卷大背头经典剪裁发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Classic",
   "Curly",
   "Medium",
   "Oval Face Shape",
   "Scissor Cut",
   "Slicked Back",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length curly brown hair, slicked straight back, with a scissor-cut finish, a classic style. Tags: Brown, Classic, Curly, Medium, Oval Face Shape, Scissor Cut, Slicked Back, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0684",
  "title": "棕发中长直刘海纹理剪裁细软发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Fine",
   "Medium",
   "Round Face Shape",
   "Scissor Cut",
   "Texture",
   "Fringe"
  ],
  "prompt": "Men's hairstyle reference: a medium-length brown mop-top with a straight blunt fringe — a straight full fringe cut evenly across the forehead and completely covering it, not side-swept and not parted, fine hair with a textured scissor-cut mop shape, the sides falling over the tops of the ears, medium brown colour. Tags: Brown, Fine, Medium, Round Face Shape, Scissor Cut, Texture, Fringe. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0686",
  "title": "长脏辫纹理浓密发型",
  "category": "长发",
  "tags": [
   "Long",
   "Oval Face Shape",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: long hair, in long dreadlocks, thick and dense, with light texture. Tags: Long, Oval Face Shape, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0687",
  "title": "黑发长非洲卷脏辫浓密发型",
  "category": "长发",
  "tags": [
   "Afro",
   "Black",
   "Long",
   "Oval Face Shape",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: long black dreadlocks with a large rounded afro crown — a big voluminous rounded afro-shaped crown of thick hair on top of the head, long thick black dreadlocks falling from beneath the crown past the shoulders on both sides, the top full and rounded, not flat and with no centre part. Tags: Afro, Black, Long, Oval Face Shape, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0689",
  "title": "棕发短纹理刘海剪裁细软发型",
  "category": "短发",
  "tags": [
   "Fine",
   "Normal",
   "Round Face Shape",
   "Texture",
   "Brown",
   "Short",
   "Fringe"
  ],
  "prompt": "Men's hairstyle reference: a short textured cut with a short fringe — short length overall ending above the ears with the ears fully visible, fine hair with light piecey texture on top, a short textured fringe at the front, neat scissor-cut sides, medium brown colour. Tags: Fine, Normal, Round Face Shape, Texture, Brown, Short, Fringe. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0691",
  "title": "棕发中长低渐变纹理蓬松发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Classic",
   "Fade",
   "Medium",
   "Round Face Shape",
   "Texture",
   "Volume"
  ],
  "prompt": "Men's hairstyle reference: medium-length brown hair, with a low fade, with strong volume, with light texture, a classic style. Tags: Brown, Classic, Fade, Medium, Round Face Shape, Texture, Volume. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0692",
  "title": "棕发直飞机头中渐变后梳发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Brown",
   "Classic",
   "Fade",
   "Fine",
   "Quiff",
   "Round Face Shape",
   "Straight",
   "taper"
  ],
  "prompt": "Men's hairstyle reference: straight brown hair, brushed up into a quiff, brushed back off the face, with a mid fade, with a tapered finish, fine and soft, a classic style. Tags: Brown, Classic, Fade, Fine, Quiff, Round Face Shape, Straight, taper. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0694",
  "title": "黑发短非洲卷渐变收尾浓密发型",
  "category": "短发",
  "tags": [
   "Afro",
   "Black",
   "Curly",
   "Short",
   "Oval Face Shape",
   "taper",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: short curly black hair, in a full afro shape, with a tapered finish, thick and dense. Tags: Afro, Black, Curly, Short, Oval Face Shape, taper, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0696",
  "title": "棕发中长直后梳浓密发型",
  "category": "中长发",
  "tags": [
   "Straight",
   "Thick",
   "Triangle Face Shape",
   "Brown",
   "Medium"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight brown hair slicked straight back — thick hair brushed back off the forehead with no centre part and no parting, straight texture, the sides and back ending around the jaw, not past the shoulders. Tags: Straight, Thick, Triangle Face Shape, Brown, Medium. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0697",
  "title": "棕发直侧分后梳经典发型",
  "category": "其他发型",
  "tags": [
   "Brown",
   "Classic",
   "Round Face Shape",
   "Scissor Cut",
   "Straight",
   "Thinning"
  ],
  "prompt": "Men's hairstyle reference: straight medium-brown hair slicked back with a side parting — a classic polished slicked-back style with a clean side part and smooth straight texture; the colour is medium brown (dark golden-brown), not blonde. Tags: Brown, Classic, Round Face Shape, Scissor Cut, Straight, Thinning. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0699",
  "title": "棕发中长直后梳发型",
  "category": "中长发",
  "tags": [
   "Normal",
   "Round Face Shape",
   "Straight",
   "Brown",
   "Medium"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight brown hair slicked back — brushed straight back off the forehead, normal density, straight texture, the hair ending above the shoulders. Tags: Normal, Round Face Shape, Straight, Brown, Medium. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0700",
  "title": "黑发短玉米辫贴头渐变发型",
  "category": "短发",
  "tags": [
   "Braids",
   "Coarse",
   "Oval Face Shape",
   "Black",
   "Short",
   "Fade"
  ],
  "prompt": "Men's hairstyle reference: short black cornrows braided tight to the scalp — neat cornrow rows lying flat and close against the head, coarse texture, short length, with faded sides. Tags: Braids, Coarse, Oval Face Shape, Black, Short, Fade. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0701",
  "title": "黑发短辫发后梳渐变发型",
  "category": "短发",
  "tags": [
   "Braids",
   "Coarse",
   "Oval Face Shape",
   "Black",
   "Short",
   "Fade"
  ],
  "prompt": "Men's hairstyle reference: short black braids pulled straight back — short braids drawn back from the hairline and ending above the neck, coarse texture, with faded sides; the braids are short, not long and not past the shoulders. Tags: Braids, Coarse, Oval Face Shape, Black, Short, Fade. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0702",
  "title": "中长微卷大背头经典剪裁发型",
  "category": "中长发",
  "tags": [
   "Classic",
   "Fine",
   "Medium",
   "Scissor Cut",
   "Slicked Back",
   "Square Face Shape",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length wavy hair, slicked straight back, with a scissor-cut finish, fine and soft, a classic style. Tags: Classic, Fine, Medium, Scissor Cut, Slicked Back, Square Face Shape, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0703",
  "title": "棕发中长刘海纹理摩登剪裁发型",
  "category": "中长发",
  "tags": [
   "Fine",
   "Medium",
   "Mod",
   "Oval Face Shape",
   "Scissor Cut",
   "Texture",
   "Brown",
   "Fringe"
  ],
  "prompt": "Men's hairstyle reference: a light brown mod haircut — fine hair with a shaggy textured fringe falling over the forehead, longer shaggy scissor-cut sides covering the ears, medium length, light brown colour throughout, not dark brown and not neat. Tags: Fine, Medium, Mod, Oval Face Shape, Scissor Cut, Texture, Brown, Fringe. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0705",
  "title": "棕发中长直纹理复古浓密发型",
  "category": "中长发",
  "tags": [
   "90s Throwback",
   "Brown",
   "Fringe",
   "Medium",
   "Oval Face Shape",
   "Straight",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: thick medium-length straight brown hair in a 1990s throwback style — a shaggy fringe falling over the forehead, longer sides covering the ears, straight texture with a shaggy textured finish; the fringe covers the forehead, there is no side part and the forehead is not exposed. Tags: 90s Throwback, Brown, Fringe, Medium, Oval Face Shape, Straight, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0706",
  "title": "棕发短纹理后梳浓密发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Square Face Shape",
   "Thick",
   "Short"
  ],
  "prompt": "Men's hairstyle reference: a short textured sweep-back in brown — thick short hair on top brushed back off the forehead with light texture, short neat sides, medium brown colour throughout. Tags: Brown, Square Face Shape, Thick, Short. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0709",
  "title": "棕发短直飞机头纹理发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Rectangle Face Shape",
   "Texture",
   "Short",
   "Quiff",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: a short straight spiky quiff in brown — the top standing up in short straight textured spikes, short neat sides, brown colour; the texture is straight and spiky, not curly. Tags: Brown, Rectangle Face Shape, Texture, Short, Quiff, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0710",
  "title": "中长直飞机头渐变收尾发型",
  "category": "中长发",
  "tags": [
   "Medium",
   "Oval Face Shape",
   "Quiff",
   "Straight",
   "taper"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight hair, brushed up into a quiff, with a tapered finish. Tags: Medium, Oval Face Shape, Quiff, Straight, taper. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0711",
  "title": "黑发非洲卷扭辫低渐变纹理发型",
  "category": "Afro 非洲卷",
  "tags": [
   "Afro",
   "Black",
   "Fade",
   "Oval Face Shape",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: a large voluminous black afro with a twist-out texture — a big full rounded afro shape with defined twist-out texture and thick density, the hair standing out large on all sides; not short twists lying close to the head. Tags: Afro, Black, Fade, Oval Face Shape, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0713",
  "title": "金发短非洲卷寸头低渐变发型",
  "category": "短发",
  "tags": [
   "Afro",
   "Blonde",
   "Buzz Cut",
   "Dyed",
   "Fade",
   "Round Face Shape",
   "Short",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: short dyed blond hair, in a full afro shape, cut very short all over, with a low fade, with light texture, thick and dense. Tags: Afro, Blonde, Buzz Cut, Dyed, Fade, Round Face Shape, Short, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0714",
  "title": "黑发短非洲卷扭辫渐变浓密发型",
  "category": "短发",
  "tags": [
   "Afro",
   "Black",
   "Fade",
   "Oval Face Shape",
   "Thick",
   "Short"
  ],
  "prompt": "Men's hairstyle reference: a short black high-top twist style — short two-strand twists standing on top in a high-top shape, thick density, with a traditional fade on the sides; the twists are short and stay on top, not hanging past the ears. Tags: Afro, Black, Fade, Oval Face Shape, Thick, Short. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0716",
  "title": "棕发中长脏辫渐变纹理发型",
  "category": "中长发",
  "tags": [
   "Oval Face Shape",
   "Texture",
   "Thick",
   "Brown",
   "Medium",
   "Fade"
  ],
  "prompt": "Men's hairstyle reference: medium-length dreadlocks falling to chin level — thick dreadlocks, dark with light brown tips, the locks ending around the chin and not past the shoulders, with faded sides. Tags: Oval Face Shape, Texture, Thick, Brown, Medium, Fade. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0717",
  "title": "短直飞机头侧分低渐变发型",
  "category": "短发",
  "tags": [
   "Classic",
   "Oval Face Shape",
   "Quiff",
   "Scissor Cut",
   "Short",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: a classic short straight quiff in medium brown — the top brushed up with a clean side part, straight texture, a scissor-cut finish with a low fade on the sides; the hair colour is medium brown, not black. Tags: Classic, Oval Face Shape, Quiff, Scissor Cut, Short, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1251",
  "title": "短直纹理浓密发型",
  "category": "短发",
  "tags": [
   "Oval Face Shape",
   "Short",
   "Straight",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: short straight hair, thick and dense, with light texture. Tags: Oval Face Shape, Short, Straight, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0719",
  "title": "长非洲卷层次浓密粗硬发型",
  "category": "长发",
  "tags": [
   "Afro",
   "Coarse",
   "Curly",
   "Long",
   "Thick",
   "Triangle Face Shape"
  ],
  "prompt": "Men's hairstyle reference: long curly hair, in a full afro shape, coarse, thick and dense, with layered ends. Tags: Afro, Coarse, Curly, Long, Thick, Triangle Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0720",
  "title": "长微卷发型",
  "category": "长发",
  "tags": [
   "Long",
   "Round Face Shape",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: long wavy brown hair with loose natural waves, parted near the middle and falling past the shoulders. Tags: Long, Round Face Shape, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0725",
  "title": "棕发中长直刘海浓密发型",
  "category": "中长发",
  "tags": [
   "Diamond Face Shape",
   "Straight",
   "Thick",
   "Brown",
   "Medium",
   "Fringe"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight brown hair in a 1960s-inspired bowl mullet — a straight fringe across the forehead, long straight side sections falling to the jaw, a longer back section, thick hair, medium brown colour, medium length ending around the jaw, not past the shoulders. Tags: Diamond Face Shape, Straight, Thick, Brown, Medium, Fringe. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0726",
  "title": "棕发短直飞机头纹理浓密发型",
  "category": "短发",
  "tags": [
   "Straight",
   "Thick",
   "Triangle Face Shape",
   "Brown",
   "Short",
   "Quiff",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: a tall swept-up quiff in brown — thick straight hair on top swept up high with strong volume and visible texture, short sides, brown colour throughout; the top stands tall and no hair falls toward the jaw. Tags: Straight, Thick, Triangle Face Shape, Brown, Short, Quiff, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0727",
  "title": "中长直飞机头层次发型",
  "category": "中长发",
  "tags": [
   "Medium",
   "Normal",
   "Quiff",
   "Square Face Shape",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight hair, brushed up into a quiff, with layered ends. Tags: Medium, Normal, Quiff, Square Face Shape, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0728",
  "title": "中长直后梳纹理发型",
  "category": "中长发",
  "tags": [
   "Diamond Face Shape",
   "Medium",
   "Normal",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight dark brown hair brushed straight back — brushed back off the forehead with no fringe, normal density, straight texture, the sides and back ending around the jaw, not past the shoulders. Tags: Diamond Face Shape, Medium, Normal, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0729",
  "title": "棕发中长狼尾纹理柔顺发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Medium",
   "Mullet",
   "Square Face Shape",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: medium-length brown hair, with a mullet tail at the back, with light texture, smooth and sleek. Tags: Brown, Medium, Mullet, Square Face Shape, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0731",
  "title": "棕发刘海纹理复古发型",
  "category": "Fringe 刘海",
  "tags": [
   "90s Throwback",
   "Brown",
   "Fringe",
   "Oval Face Shape",
   "Scissor Cut",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: brown hair, with a fringe falling over the forehead, with a scissor-cut finish, with light texture, thick and dense, a 90s throwback style. Tags: 90s Throwback, Brown, Fringe, Oval Face Shape, Scissor Cut, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0733",
  "title": "棕发短侧分纹理经典发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Classic",
   "Scissor Cut",
   "Square Face Shape",
   "Texture",
   "Thick",
   "Short"
  ],
  "prompt": "Men's hairstyle reference: a short brown classic scissor cut with a side part — thick brown hair with a textured top and a neat side part, tidy scissor-cut sides ending above the ears so the ears are fully visible; the sides are short and do not cover the ears. Tags: Brown, Classic, Scissor Cut, Square Face Shape, Texture, Thick, Short. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0735",
  "title": "棕发中长直后梳经典发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Classic",
   "Medium",
   "Square Face Shape",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight brown hair swept straight back from the forehead in a classic swept-back style with absolutely no parting, no center part, no side part and no parting line anywhere; every strand at the front hairline combed directly backward in one unbroken sweep; the sides left long and falling to chin level beside the ears, with a tapered finish at the nape; smooth natural finish. Tags: Brown, Classic, Medium, Square Face Shape, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0736",
  "title": "黑发短寸头中渐变经典发型",
  "category": "短发",
  "tags": [
   "Black",
   "Classic",
   "Oval Face Shape",
   "Buzz Cut",
   "Short"
  ],
  "prompt": "Men's hairstyle reference: short black hair, cut very short all over, with a mid fade, a classic style. Tags: Black, Classic, Oval Face Shape, Buzz Cut, Short. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0738",
  "title": "短非洲卷中渐变纹理浓密发型",
  "category": "短发",
  "tags": [
   "Afro",
   "Curly",
   "Fade",
   "Oval Face Shape",
   "Short",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: short curly hair, in a full afro shape, with a mid fade, thick and dense, with light texture. Tags: Afro, Curly, Fade, Oval Face Shape, Short, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1252",
  "title": "金发短寸头漂染发型",
  "category": "短发",
  "tags": [
   "Blonde",
   "Buzz Cut",
   "Short",
   "Triangle Face Shape"
  ],
  "prompt": "Men's hairstyle reference: short bleached blond hair, cut very short all over. Tags: Blonde, Buzz Cut, Short, Triangle Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0740",
  "title": "长微卷中分剪裁细软发型",
  "category": "长发",
  "tags": [
   "Centre Part",
   "Fine",
   "Long",
   "Round Face Shape",
   "Scissor Cut",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: long fine medium-brown hair with soft loose waves and a clean centre part, scissor-cut lengths falling past the ears to below the jaw with natural flowing movement. Tags: Centre Part, Fine, Long, Round Face Shape, Scissor Cut, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0741",
  "title": "棕发直渐变收尾后梳经典发型",
  "category": "Taper 渐层",
  "tags": [
   "Brown",
   "Classic",
   "Round Face Shape",
   "Straight",
   "taper",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: straight brown hair, brushed back off the face, with a tapered finish, thick and dense, a classic style. Tags: Brown, Classic, Round Face Shape, Straight, taper, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0743",
  "title": "金发中长微卷中分纹理剪裁发型",
  "category": "中长发",
  "tags": [
   "Blonde",
   "Centre Part",
   "Medium",
   "Oval Face Shape",
   "Scissor Cut",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length wavy blond hair, with a centre part, with a scissor-cut finish, with light texture. Tags: Blonde, Centre Part, Medium, Oval Face Shape, Scissor Cut, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0744",
  "title": "中长微卷纹理经典发型",
  "category": "中长发",
  "tags": [
   "Classic",
   "Medium",
   "Oval Face Shape",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length wavy hair, with light texture, a classic style. Tags: Classic, Medium, Oval Face Shape, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0745",
  "title": "黑发短平头纹理经典发型",
  "category": "短发",
  "tags": [
   "Classic",
   "Round Face Shape",
   "Short",
   "Texture",
   "Black"
  ],
  "prompt": "Men's hairstyle reference: short dark black-brown hair in a classic flat-top textured cut with short neat sides, dark all over with subtle natural grey only at the temples. Tags: Classic, Round Face Shape, Short, Texture, Black. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0746",
  "title": "棕发短飞机头渐变纹理发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Fade",
   "Oval Face Shape",
   "Quiff",
   "Short",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: short brown hair, brushed up into a quiff, with a fade, with light texture, thick and dense. Tags: Brown, Fade, Oval Face Shape, Quiff, Short, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0748",
  "title": "短法式碎盖渐变收尾凌乱发型",
  "category": "短发",
  "tags": [
   "Diamond Face Shape",
   "French Crop",
   "Scissor Cut",
   "Short",
   "taper"
  ],
  "prompt": "Men's hairstyle reference: a short French crop in ginger red hair with a straight cropped fringe across the forehead, scissor-cut textured top and a gently tapered finish at the sides and back. Tags: Diamond Face Shape, French Crop, Scissor Cut, Short, taper. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0749",
  "title": "红发中长中分复古剪裁发型",
  "category": "中长发",
  "tags": [
   "90s Throwback",
   "Centre Part",
   "Fine",
   "Fringe",
   "Medium",
   "Oval Face Shape",
   "Red",
   "Scissor Cut"
  ],
  "prompt": "Men's hairstyle reference: medium-length red hair, with a centre part, with a fringe falling over the forehead, with a scissor-cut finish, fine and soft, a 90s throwback style. Tags: 90s Throwback, Centre Part, Fine, Fringe, Medium, Oval Face Shape, Red, Scissor Cut. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0750",
  "title": "黑发飞机头贴皮渐变经典发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Asian Hair",
   "Black",
   "Classic",
   "Oval Face Shape",
   "Quiff",
   "Skin Fade"
  ],
  "prompt": "Men's hairstyle reference: black hair, brushed up into a quiff, with a skin fade, a classic style. Tags: Asian Hair, Black, Classic, Oval Face Shape, Quiff, Skin Fade. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0751",
  "title": "金发侧扫碎刘海漂染发型",
  "category": "其他发型",
  "tags": [
   "Blonde",
   "Diamond Face Shape",
   "Dyed",
   "Normal",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: bleached blonde short hair with a textured spiky fringe swept up and to the side, piecey separated strands standing at the front and short tidy sides. Tags: Blonde, Diamond Face Shape, Dyed, Normal, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0752",
  "title": "金发中长直丸子头纹理细软发型",
  "category": "中长发",
  "tags": [
   "Blonde",
   "Dyed",
   "Fine",
   "Medium",
   "Oval Face Shape",
   "Straight",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight dyed blond hair, pulled up into a top knot, fine and soft, with light texture. Tags: Blonde, Dyed, Fine, Medium, Oval Face Shape, Straight, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0754",
  "title": "染发微卷纹理发型",
  "category": "其他发型",
  "tags": [
   "Dyed",
   "Oval Face Shape",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: wavy dyed hair, with light texture. Tags: Dyed, Oval Face Shape, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0757",
  "title": "灰发直渐变收尾后梳经典发型",
  "category": "Taper 渐层",
  "tags": [
   "Classic",
   "Fine",
   "Grey",
   "Scissor Cut",
   "Square Face Shape",
   "Straight",
   "taper"
  ],
  "prompt": "Men's hairstyle reference: straight grey hair, brushed back off the face, with a tapered finish, with a scissor-cut finish, fine and soft, a classic style. Tags: Classic, Fine, Grey, Scissor Cut, Square Face Shape, Straight, taper. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0759",
  "title": "长卷刘海纹理发型",
  "category": "长发",
  "tags": [
   "Curly",
   "Fringe",
   "Long",
   "Square Face Shape",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: long light-brown hair with loose defined curls and soft waves and a curly fringe falling onto the forehead, lengths falling past the shoulders with textured layers. Tags: Curly, Fringe, Long, Square Face Shape, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0760",
  "title": "寸头高渐变细软发型",
  "category": "寸头 Buzz Cut",
  "tags": [
   "Buzz Cut",
   "Fade",
   "Fine",
   "Oval Face Shape",
   "Skin Fade"
  ],
  "prompt": "Men's hairstyle reference: a very short buzz cut, with a high fade, with a skin fade, fine and soft. Tags: Buzz Cut, Fade, Fine, Oval Face Shape, Skin Fade. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0761",
  "title": "棕发长微卷侧铲侧分纹理发型",
  "category": "长发",
  "tags": [
   "Brown",
   "Long",
   "Side Part",
   "Square Face Shape",
   "Texture",
   "Undercut",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: long wavy brown hair, with a side part, with shaved sides, with light texture. Tags: Brown, Long, Side Part, Square Face Shape, Texture, Undercut, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0762",
  "title": "中长侧分凌乱纹理发型",
  "category": "中长发",
  "tags": [
   "Medium",
   "Side Part",
   "Square Face Shape",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: medium-length hair, with a side part, tousled, with light texture. Tags: Medium, Side Part, Square Face Shape, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0764",
  "title": "中长直飞机头渐变收尾层次发型",
  "category": "中长发",
  "tags": [
   "Asian",
   "Medium",
   "Quiff",
   "Rectangle Face Shape",
   "Straight",
   "taper"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight hair, brushed up into a quiff, with a tapered finish, with layered ends. Tags: Asian, Medium, Quiff, Rectangle Face Shape, Straight, taper. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0765",
  "title": "棕发短直平头高渐变纹理发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Classic",
   "Fade",
   "Oval Face Shape",
   "Short",
   "Straight",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: short straight brown hair, in a short crew cut, with a high fade, with light texture, thick and dense, a classic style. Tags: Brown, Classic, Fade, Oval Face Shape, Short, Straight, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0766",
  "title": "黑发非洲卷发际刻线渐变收尾纹理发型",
  "category": "Afro 非洲卷",
  "tags": [
   "Afro",
   "Black",
   "Fade",
   "Square Face Shape",
   "taper",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: very short close-cropped black afro hair kept low and tight to the head, short dense coils with a taper fade on the sides and back and a sharp crisp line-up along the hairline and temples. Tags: Afro, Black, Fade, Square Face Shape, taper, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0768",
  "title": "漂染非洲卷低渐变纹理浓密发型",
  "category": "Afro 非洲卷",
  "tags": [
   "Afro",
   "Blonde",
   "Dyed",
   "Rectangle Face Shape",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: a short tapered afro with thick textured coils dyed bleached platinum blonde on top and a low fade on the sides and back. Tags: Afro, Blonde, Dyed, Rectangle Face Shape, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0769",
  "title": "黑发直双飞机头中分发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Black",
   "Centre Part",
   "Quiff",
   "Round Face Shape",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: short straight black hair with a centre part styled into a double quiff — two distinct raised quiff peaks, one on each side of the centre part, smooth finish and short neat sides. Tags: Black, Centre Part, Quiff, Round Face Shape, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0771",
  "title": "棕发卷蓬巴杜飞机头经典发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Brown",
   "Classic",
   "Curly",
   "Pompadour",
   "Quiff",
   "Rectangle Face Shape",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: curly brown hair, swept up into a pompadour, brushed up into a quiff, thick and dense, a classic style. Tags: Brown, Classic, Curly, Pompadour, Quiff, Rectangle Face Shape, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0772",
  "title": "中长微卷蓬巴杜飞机头纹理发型",
  "category": "中长发",
  "tags": [
   "Classic",
   "Medium",
   "Oval Face Shape",
   "Pompadour",
   "Quiff",
   "Texture",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length wavy hair, swept up into a pompadour, brushed up into a quiff, with light texture, thick and dense, a classic style. Tags: Classic, Medium, Oval Face Shape, Pompadour, Quiff, Texture, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0773",
  "title": "灰发短卷纹理发型",
  "category": "短发",
  "tags": [
   "Curly",
   "Grey",
   "Round Face Shape",
   "Short",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: short curly grey hair, with light texture. Tags: Curly, Grey, Round Face Shape, Short, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0774",
  "title": "棕发直飞机头侧分低渐变发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Brown",
   "Fade",
   "Quiff",
   "Round Face Shape",
   "Straight",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: straight brown hair, brushed up into a quiff, with a side part, with a low fade, thick and dense. Tags: Brown, Fade, Quiff, Round Face Shape, Straight, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0775",
  "title": "棕发直平头低渐变纹理发型",
  "category": "其他发型",
  "tags": [
   "Brown",
   "Oval Face Shape",
   "Scissor Cut",
   "Straight",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: straight brown hair, in a short crew cut, with a low fade, with a scissor-cut finish, with light texture, thick and dense. Tags: Brown, Oval Face Shape, Scissor Cut, Straight, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0776",
  "title": "灰发短直平头纹理浓密发型",
  "category": "短发",
  "tags": [
   "Grey",
   "Round Face Shape",
   "Short",
   "Straight",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: a short natural grey crew cut — full thick coverage with clearly visible short length on top, straight texture and even density with no scalp showing through; a crew cut with real short hair length, not a shaved buzz cut. Tags: Grey, Round Face Shape, Short, Straight, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0778",
  "title": "黑发非洲卷寸头经典发型",
  "category": "寸头 Buzz Cut",
  "tags": [
   "Afro",
   "Black",
   "Buzz Cut",
   "Classic",
   "Oval Face Shape"
  ],
  "prompt": "Men's hairstyle reference: black hair, in a full afro shape, cut very short all over, a classic style. Tags: Afro, Black, Buzz Cut, Classic, Oval Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0779",
  "title": "中长微卷发型",
  "category": "中长发",
  "tags": [
   "Diamond Face Shape",
   "Medium",
   "Normal",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length wavy brown hair swept to the side with loose natural waves, the ends reaching ear level. Tags: Diamond Face Shape, Medium, Normal, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0780",
  "title": "灰发短飞机头平头纹理发型",
  "category": "短发",
  "tags": [
   "Classic",
   "Grey",
   "Quiff",
   "Round Face Shape",
   "Scissor Cut",
   "Short",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: short grey hair, brushed up into a quiff, in a short crew cut, with a scissor-cut finish, with light texture, a classic style. Tags: Classic, Grey, Quiff, Round Face Shape, Scissor Cut, Short, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0781",
  "title": "金发短直法式碎盖经典细软发型",
  "category": "短发",
  "tags": [
   "Blonde",
   "Classic",
   "crop",
   "Fine",
   "French Crop",
   "Oval Face Shape",
   "Short",
   "Straight",
   "Thinning"
  ],
  "prompt": "Men's hairstyle reference: short straight blond hair, in a French crop with a short textured fringe, fine and soft, thinning, a classic style. Tags: Blonde, Classic, crop, Fine, French Crop, Oval Face Shape, Short, Straight, Thinning. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1253",
  "title": "棕发中长飞机头侧分剪裁发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Medium",
   "Quiff",
   "Scissor Cut",
   "Square Face Shape",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: medium-length brown hair, brushed up into a quiff, with a side part, with a scissor-cut finish, thick and dense. Tags: Brown, Medium, Quiff, Scissor Cut, Square Face Shape, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0784",
  "title": "中长直狼尾大背头渐变发型",
  "category": "中长发",
  "tags": [
   "Fade",
   "Medium",
   "Mullet",
   "Slicked Back",
   "Square Face Shape",
   "Straight",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight hair, slicked straight back, with a mullet tail at the back, with a fade, thick and dense. Tags: Fade, Medium, Mullet, Slicked Back, Square Face Shape, Straight, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0785",
  "title": "灰发短碎盖纹理发型",
  "category": "短发",
  "tags": [
   "crop",
   "Grey",
   "Round Face Shape",
   "Short",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: short grey hair, in a short textured crop, with light texture. Tags: crop, Grey, Round Face Shape, Short, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0787",
  "title": "棕发中长微卷纹理发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Medium",
   "Oval Face Shape",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length wavy brown hair, with light texture. Tags: Brown, Medium, Oval Face Shape, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1254",
  "title": "棕发短法式碎盖纹理经典发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Classic",
   "French Crop",
   "Rectangle Face Shape",
   "Short",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: short brown hair, in a French crop with a short textured fringe, with light texture, thick and dense, a classic style. Tags: Brown, Classic, French Crop, Rectangle Face Shape, Short, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0795",
  "title": "棕发中长卷飞机头高顶纹理发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Curly",
   "Grey",
   "High Top",
   "Medium",
   "Oval Face Shape",
   "Quiff",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: medium-length curly brown hair, brushed up into a quiff, with a high-top shape, with light texture, thick and dense. Tags: Brown, Curly, Grey, High Top, Medium, Oval Face Shape, Quiff, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0796",
  "title": "棕发微卷长鬓角飞机头经典发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Brown",
   "Classic",
   "Oval Face Shape",
   "Quiff",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: wavy brown hair, with long sideburns, brushed up into a quiff, thick and dense, a classic style. Tags: Brown, Classic, Oval Face Shape, Quiff, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0798",
  "title": "短卷刘海凯撒头渐变发型",
  "category": "短发",
  "tags": [
   "Curly",
   "Fade",
   "Fringe",
   "Oval Face Shape",
   "Short",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: short curly hair, in a Caesar cut with a short straight fringe, with a fade, with light texture. Tags: Curly, Fade, Fringe, Oval Face Shape, Short, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0799",
  "title": "短微卷飞机头纹理经典发型",
  "category": "短发",
  "tags": [
   "Classic",
   "Oval Face Shape",
   "Quiff",
   "Short",
   "Texture",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: short wavy hair, brushed up into a quiff, with light texture, thick and dense, a classic style. Tags: Classic, Oval Face Shape, Quiff, Short, Texture, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0800",
  "title": "直侧分中渐变浓密发型",
  "category": "Fade 渐变",
  "tags": [
   "Asian",
   "Coarse",
   "Diamond Face Shape",
   "Fade",
   "Skin Fade",
   "Straight",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: straight hair, with a side part, with a mid fade, with a skin fade, thick and dense, coarse. Tags: Asian, Coarse, Diamond Face Shape, Fade, Skin Fade, Straight, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0801",
  "title": "棕发中长后梳细软发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Fine",
   "Square Face Shape",
   "Medium"
  ],
  "prompt": "Men's hairstyle reference: medium-length fine medium-brown hair swept back softly with light natural volume, fine texture with a very slight wave, lengths falling around the ears. Tags: Brown, Fine, Square Face Shape, Medium. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0805",
  "title": "棕发中长侧分纹理发型",
  "category": "中长发",
  "tags": [
   "Diamond Face Shape",
   "Medium",
   "Brown",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: medium-length brown hair, with a side part, with light texture. Tags: Diamond Face Shape, Medium, Brown, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0810",
  "title": "红发中长微卷层次浓密发型",
  "category": "中长发",
  "tags": [
   "Medium",
   "Oval Face Shape",
   "Red",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium collar-length red hair in a layered cut with a slight natural wave, thick full body, the ends just reaching the collar and not past the shoulders. Tags: Medium, Oval Face Shape, Red, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0811",
  "title": "中长直纹理发型",
  "category": "中长发",
  "tags": [
   "Diamond Face Shape",
   "Medium",
   "Normal",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight hair, with light texture. Tags: Diamond Face Shape, Medium, Normal, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0812",
  "title": "棕发中长浓密飞机头渐变发型",
  "category": "中长发",
  "tags": [
   "Fade",
   "Medium",
   "Quiff",
   "Rectangle Face Shape",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: thick full medium-length brown hair styled into a tall voluminous quiff swept up and back with dense coverage on top and clean faded sides. Tags: Fade, Medium, Quiff, Rectangle Face Shape, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0818",
  "title": "中长细软发型",
  "category": "中长发",
  "tags": [
   "Fine",
   "Medium",
   "Oval Face Shape"
  ],
  "prompt": "Men's hairstyle reference: medium-length fine brown straight hair in a classic swept-back style with a high side part, combed back and to the side, lengths ending around ear to jaw level, no centre part. Tags: Fine, Medium, Oval Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0822",
  "title": "黑发非洲卷碎盖中渐变经典发型",
  "category": "Afro 非洲卷",
  "tags": [
   "Afro",
   "Black",
   "Classic",
   "crop",
   "Fade",
   "Oval Face Shape"
  ],
  "prompt": "Men's hairstyle reference: black hair, in a full afro shape, in a short textured crop, with a mid fade, a classic style. Tags: Afro, Black, Classic, crop, Fade, Oval Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0823",
  "title": "黑发非洲卷波浪纹碎盖渐变发型",
  "category": "Afro 非洲卷",
  "tags": [
   "Afro",
   "Black",
   "crop",
   "Curly",
   "Fade",
   "Oval Face Shape",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: very short close-cropped black afro hair with a clearly visible 360 wave pattern across the top, a tight low crop kept flat and short with a clean fade on the sides and back and no fringe. Tags: Afro, Black, crop, Curly, Fade, Oval Face Shape, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0824",
  "title": "棕发短法式碎盖纹理细软发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Fine",
   "French Crop",
   "Fringe",
   "Short",
   "Square Face Shape",
   "Texture",
   "Thinning"
  ],
  "prompt": "Men's hairstyle reference: short brown hair, in a French crop with a short textured fringe, fine and soft, with light texture, thinning. Tags: Brown, Fine, French Crop, Fringe, Short, Square Face Shape, Texture, Thinning. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0826",
  "title": "灰发飞机头浓密发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Beard",
   "Grey",
   "Oval Face Shape",
   "Quiff",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: grey hair, brushed up into a quiff, thick and dense, worn with a beard. Tags: Beard, Grey, Oval Face Shape, Quiff, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0828",
  "title": "短非洲卷低渐变纹理发型",
  "category": "短发",
  "tags": [
   "Afro",
   "Oval Face Shape",
   "Short",
   "Skin Fade",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: short hair, in a full afro shape, with a low fade, with a skin fade, with light texture. Tags: Afro, Oval Face Shape, Short, Skin Fade, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0829",
  "title": "棕发短微卷渐变收尾纹理浓密发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Short",
   "Square Face Shape",
   "taper",
   "Texture",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: short wavy brown hair, with a tapered finish, thick and dense, with light texture. Tags: Brown, Short, Square Face Shape, taper, Texture, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0830",
  "title": "棕发短微卷经典剪裁浓密发型",
  "category": "其他发型",
  "tags": [
   "Brown",
   "Classic",
   "Wavy",
   "Oval Face Shape",
   "Scissor Cut",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: short thick brown hair in short waves — a classic scissor cut with dense full hair and soft short wave movement on top; short waves, not tight curls. Tags: Brown, Classic, Wavy, Oval Face Shape, Scissor Cut, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0832",
  "title": "短非洲卷发际刻线寸头渐变发型",
  "category": "短发",
  "tags": [
   "Afro",
   "Beard",
   "Buzz Cut",
   "Classic",
   "Fade",
   "Oval Face Shape",
   "Short"
  ],
  "prompt": "Men's hairstyle reference: short hair, in a full afro shape, cut very short all over, with a shaved line design at the hairline, with a fade, a classic style, worn with a beard. Tags: Afro, Beard, Buzz Cut, Classic, Fade, Oval Face Shape, Short. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0834",
  "title": "飞机头凌乱细软发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Beard",
   "Fine",
   "Quiff",
   "Triangle Face Shape"
  ],
  "prompt": "Men's hairstyle reference: a quiff, tousled, fine and soft, worn with a beard. Tags: Beard, Fine, Quiff, Triangle Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0837",
  "title": "中长直蓬巴杜现代感发型",
  "category": "中长发",
  "tags": [
   "Medium",
   "Normal",
   "Oval Face Shape",
   "Pompadour",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight hair, swept up into a pompadour, a modern feel. Tags: Medium, Normal, Oval Face Shape, Pompadour, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0839",
  "title": "红发中长直商务款现代感发型",
  "category": "中长发",
  "tags": [
   "Medium",
   "Oval Face Shape",
   "Red",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight red hair, a modern feel, a neat business style. Tags: Medium, Oval Face Shape, Red, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1255",
  "title": "蓬巴杜飞机头纹理发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Oval Face Shape",
   "Pompadour",
   "Quiff",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: a pompadour, brushed up into a quiff, with light texture. Tags: Oval Face Shape, Pompadour, Quiff, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0847",
  "title": "短卷纹理剪裁浓密发型",
  "category": "短发",
  "tags": [
   "Beard",
   "Curly",
   "Oval Face Shape",
   "Scissor Cut",
   "Short",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: short curly hair, with a scissor-cut finish, thick and dense, with light texture, worn with a beard. Tags: Beard, Curly, Oval Face Shape, Scissor Cut, Short, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0848",
  "title": "金发非洲卷寸头纹理发型",
  "category": "寸头 Buzz Cut",
  "tags": [
   "Afro",
   "Blonde",
   "Buzz Cut",
   "Dyed",
   "Oval Face Shape",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: dyed blond hair, in a full afro shape, cut very short all over, with light texture. Tags: Afro, Blonde, Buzz Cut, Dyed, Oval Face Shape, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0850",
  "title": "黑发非洲卷碎盖高渐变纹理发型",
  "category": "Afro 非洲卷",
  "tags": [
   "Afro",
   "Black",
   "crop",
   "Fade",
   "Receding",
   "Round Face Shape",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: black hair, in a full afro shape, in a short textured crop, with a high fade, with light texture, thick and dense, with a receding hairline. Tags: Afro, Black, crop, Fade, Receding, Round Face Shape, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0852",
  "title": "黑发直纹理发型",
  "category": "其他发型",
  "tags": [
   "Asian",
   "Black",
   "Rectangle Face Shape",
   "Straight",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: straight black hair, with light texture. Tags: Asian, Black, Rectangle Face Shape, Straight, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0853",
  "title": "棕发中长长刘海",
  "category": "中长发",
  "tags": [
   "Asian",
   "Brown",
   "Medium",
   "Rectangle Face Shape"
  ],
  "prompt": "Men's hairstyle reference: medium-length hair with a long fringe in dark brown — warm-brown strands with a long fringe falling forward over the forehead and medium length around the sides; the colour is dark warm brown, not black. Tags: Asian, Brown, Medium, Rectangle Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0854",
  "title": "金发短寸低渐变发型",
  "category": "短发",
  "tags": [
   "Blonde",
   "Coloured Hair",
   "Dyed",
   "Fade",
   "Oval Face Shape",
   "Texture",
   "Buzz Cut"
  ],
  "prompt": "Men's hairstyle reference: a very short platinum blonde buzz cut, near-shaved evenly all over the top with minimal length and a low fade on the sides and back. Tags: Blonde, Coloured Hair, Dyed, Fade, Oval Face Shape, Texture, Buzz Cut. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0856",
  "title": "红发短卷经典剪裁浓密发型",
  "category": "短发",
  "tags": [
   "Classic",
   "Curly",
   "Short",
   "Oval Face Shape",
   "Red",
   "Scissor Cut",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: short curly red hair, with a scissor-cut finish, thick and dense, a classic style. Tags: Classic, Curly, Short, Oval Face Shape, Red, Scissor Cut, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0858",
  "title": "棕发飞机头渐变收尾后梳发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Brown",
   "Classic",
   "Quiff",
   "Round Face Shape",
   "taper"
  ],
  "prompt": "Men's hairstyle reference: brown hair, brushed up into a quiff, brushed back off the face, with a tapered finish, a classic style. Tags: Brown, Classic, Quiff, Round Face Shape, taper. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0859",
  "title": "黑发直侧分经典浓密发型",
  "category": "Side Part 侧分",
  "tags": [
   "Black",
   "Classic",
   "Oval Face Shape",
   "Side Part",
   "Straight",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: straight black hair, with a side part, thick and dense, a classic style. Tags: Black, Classic, Oval Face Shape, Side Part, Straight, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0861",
  "title": "棕发短直纹理剪裁浓密发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Scissor Cut",
   "Short",
   "Square Face Shape",
   "Straight",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: short straight brown hair, with a scissor-cut finish, thick and dense, with light texture. Tags: Brown, Scissor Cut, Short, Square Face Shape, Straight, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0862",
  "title": "直飞机头侧分经典浓密发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Classic",
   "Quiff",
   "Square Face Shape",
   "Straight",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: straight hair, brushed up into a quiff, with a side part, thick and dense, a classic style. Tags: Classic, Quiff, Square Face Shape, Straight, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0864",
  "title": "棕发直侧分渐变收尾经典发型",
  "category": "Taper 渐层",
  "tags": [
   "Brown",
   "Classic",
   "Rectangle Face Shape",
   "Straight",
   "taper"
  ],
  "prompt": "Men's hairstyle reference: short brown straight hair in a slicked-down side-part taper — the top is short and combed flat and neat against the head with a clean side part and a smooth sleek finish, no volume on top, with short neatly tapered sides and back. Tags: Brown, Classic, Rectangle Face Shape, Straight, taper. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0865",
  "title": "短直纹理经典细软发型",
  "category": "短发",
  "tags": [
   "Classic",
   "Fine",
   "Oval Face Shape",
   "Short",
   "Straight",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: short straight fine dark-brown hair with a textured top of moderate length swept to the side — clearly longer than a crew cut, with soft piecey texture, a short natural front edge and neat classic short sides. Tags: Classic, Fine, Oval Face Shape, Short, Straight, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0866",
  "title": "棕发短直渐变收尾发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Rectangle Face Shape",
   "Short",
   "Straight",
   "taper"
  ],
  "prompt": "Men's hairstyle reference: short straight brown hair, with a tapered finish. Tags: Brown, Rectangle Face Shape, Short, Straight, taper. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0867",
  "title": "黑发长直大背头细软发型",
  "category": "长发",
  "tags": [
   "Black",
   "Dyed",
   "Fine",
   "Long",
   "Long Face Shape",
   "Slicked Back",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: long straight dyed black hair, slicked straight back, fine and soft. Tags: Black, Dyed, Fine, Long, Long Face Shape, Slicked Back, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0868",
  "title": "寸头浓密粗硬发型",
  "category": "寸头 Buzz Cut",
  "tags": [
   "Buzz Cut",
   "Coarse",
   "Thick",
   "Triangle Face Shape"
  ],
  "prompt": "Men's hairstyle reference: a very short buzz cut, coarse, thick and dense. Tags: Buzz Cut, Coarse, Thick, Triangle Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0869",
  "title": "短直飞机头纹理经典发型",
  "category": "短发",
  "tags": [
   "Classic",
   "Quiff",
   "Round Face Shape",
   "Short",
   "Straight",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: short straight hair, brushed up into a quiff, with light texture, thick and dense, a classic style. Tags: Classic, Quiff, Round Face Shape, Short, Straight, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0871",
  "title": "灰发蓬巴杜经典剪裁发型",
  "category": "Pompadour 蓬巴杜",
  "tags": [
   "Classic",
   "Grey",
   "Pompadour",
   "Scissor Cut",
   "Square Face Shape",
   "Thin",
   "Thinning"
  ],
  "prompt": "Men's hairstyle reference: grey hair, swept up into a pompadour, with a scissor-cut finish, thinning, a classic style. Tags: Classic, Grey, Pompadour, Scissor Cut, Square Face Shape, Thin, Thinning. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0872",
  "title": "短直后梳层次经典发型",
  "category": "短发",
  "tags": [
   "Asian Hair",
   "Classic",
   "Oval Face Shape",
   "Scissor Cut",
   "Short",
   "Straight",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: short black straight thick hair brushed up and back with the forehead completely clear and fully exposed, in a layered scissor cut — neat classic short sides, visible layering through the top, and nothing at all falling onto the forehead. Tags: Asian Hair, Classic, Oval Face Shape, Scissor Cut, Short, Straight, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0874",
  "title": "中长微卷纹理浓密发型",
  "category": "中长发",
  "tags": [
   "Medium",
   "Round Face Shape",
   "Texture",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length wavy hair, thick and dense, with light texture. Tags: Medium, Round Face Shape, Texture, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0875",
  "title": "棕发短卷纹理经典浓密发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Classic",
   "Curly",
   "Short",
   "Round Face Shape",
   "Texture",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: short brown curly hair kept short all over and ending above the ears — thick dense natural curls with soft waves in a textured classic cut, tidy short sides and the ears fully visible. Tags: Brown, Classic, Curly, Short, Round Face Shape, Texture, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0878",
  "title": "棕发中长凌乱纹理发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Medium",
   "Round Face Shape",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: medium-length brown hair, tousled, with light texture. Tags: Brown, Medium, Round Face Shape, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0879",
  "title": "中长直刘海摩登发型",
  "category": "中长发",
  "tags": [
   "Medium",
   "Mod",
   "Normal",
   "Round Face Shape",
   "Fringe"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight hair, with a fringe falling over the forehead, a mod style. Tags: Medium, Mod, Normal, Round Face Shape, Fringe. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0881",
  "title": "长微卷细软发型",
  "category": "长发",
  "tags": [
   "Fine",
   "Long",
   "Oval Face Shape",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: long wavy hair, fine and soft. Tags: Fine, Long, Oval Face Shape, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0882",
  "title": "棕发长微卷层次纹理细软发型",
  "category": "长发",
  "tags": [
   "Brown",
   "Fine",
   "Long",
   "Oval Face Shape",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: long wavy brown hair, fine and soft, with light texture, with layered ends. Tags: Brown, Fine, Long, Oval Face Shape, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0884",
  "title": "金发中长非洲卷剃短两侧纹理发型",
  "category": "中长发",
  "tags": [
   "Afro",
   "Blonde",
   "Dyed",
   "Medium",
   "Oval Face Shape",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: a medium-length curly afro-textured top dyed platinum blonde — tight springy curls covering the top of the head, in strong contrast with closely shaved dark sides cut very short. Tags: Afro, Blonde, Dyed, Medium, Oval Face Shape, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0885",
  "title": "中长飞机头经典剪裁浓密发型",
  "category": "中长发",
  "tags": [
   "Classic",
   "Medium",
   "Quiff",
   "Scissor Cut",
   "Square Face Shape",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: a medium-length quiff in light brown, dark-blonde hair — thick hair with the front swept up and back into a soft rounded quiff, classic scissor-cut sides kept neat and a natural smooth finish. Tags: Classic, Medium, Quiff, Scissor Cut, Square Face Shape, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0886",
  "title": "棕发短直纹理平头侧分发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Fine",
   "Oval Face Shape",
   "Short",
   "Side Part",
   "Straight",
   "Texture",
   "Fade"
  ],
  "prompt": "Men's hairstyle reference: a short brown textured crew cut with a low fade — fine straight brown hair cut short on top with light piecey texture and a subtle side part, a short neat front hairline, and the sides and back blended into a low fade. Tags: Brown, Fine, Oval Face Shape, Short, Side Part, Straight, Texture, Fade. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0888",
  "title": "棕发卷纹理浓密年代复古发型",
  "category": "其他发型",
  "tags": [
   "Brown",
   "Curly",
   "Oval Face Shape",
   "Texture",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: a short brown curly crop — thick textured curls kept short all over with the top swept up, lengths ending above the ears, a natural wavy curl pattern and neat short sides. Tags: Brown, Curly, Oval Face Shape, Texture, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0889",
  "title": "棕发短寸头短刘海碎盖渐变发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Buzz Cut",
   "crop",
   "Fade",
   "Fringe",
   "Oval Face Shape",
   "Short",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: an ultra-short brown buzz cut with a micro fringe and a low fade — the top clipped almost flat with a very short straight micro fringe, straight short stubble on top with no curl at all, blending into a low fade on the sides. Tags: Brown, Buzz Cut, crop, Fade, Fringe, Oval Face Shape, Short, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0890",
  "title": "短莫西干狼尾剃线发型",
  "category": "短发",
  "tags": [
   "Fine",
   "Mullet",
   "Oval Face Shape",
   "Short",
   "Mohawk"
  ],
  "prompt": "Men's hairstyle reference: a mullet mohawk — one single narrow central strip of short, flat, dark straight hair running front-to-back over the crown, with thin parallel shaved lines carved into the strip running front-to-back; the strip is plain flat short hair, explicitly not braided and not cornrows, with no plaited or woven texture; both sides of the head shaved skin-close to the scalp, and a short mullet tail at the nape. Tags: Fine, Mullet, Oval Face Shape, Short, Mohawk. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0892",
  "title": "红发短刘海渐变发型",
  "category": "短发",
  "tags": [
   "Coloured Hair",
   "Fade",
   "Fringe",
   "Oval Face Shape",
   "Red",
   "Short"
  ],
  "prompt": "Men's hairstyle reference: short dyed red hair, with a short fringe, with a fade. Tags: Coloured Hair, Fade, Fringe, Oval Face Shape, Red, Short. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0893",
  "title": "金发直后梳发型",
  "category": "其他发型",
  "tags": [
   "Blonde",
   "Dyed",
   "Normal",
   "Rectangle Face Shape",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: straight dyed blond hair, brushed back off the face. Tags: Blonde, Dyed, Normal, Rectangle Face Shape, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0894",
  "title": "金发中长直后梳发型",
  "category": "中长发",
  "tags": [
   "Blonde",
   "Dyed",
   "Medium",
   "Normal",
   "Rectangle Face Shape",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight dyed blond hair, brushed back off the face. Tags: Blonde, Dyed, Medium, Normal, Rectangle Face Shape, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0895",
  "title": "黑发非洲卷纹理发型",
  "category": "Afro 非洲卷",
  "tags": [
   "Afro",
   "Black",
   "Oval Face Shape",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: black hair, in a full afro shape, with light texture. Tags: Afro, Black, Oval Face Shape, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0896",
  "title": "卷狼尾碎盖低渐变发型",
  "category": "Mullet 狼尾",
  "tags": [
   "crop",
   "Curly",
   "Fade",
   "Mullet",
   "Round Face Shape",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: a short curly cropped top with a low fade — short wavy curly hair cropped close on top with a textured fringe, a low fade on the sides and back, and only a very short mini-mullet tail at the nape. Tags: crop, Curly, Fade, Mullet, Round Face Shape, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1256",
  "title": "中长卷浓密发型",
  "category": "中长发",
  "tags": [
   "Curly",
   "Medium",
   "Square Face Shape",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length curly hair, thick and dense. Tags: Curly, Medium, Square Face Shape, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0900",
  "title": "棕发长卷发型",
  "category": "长发",
  "tags": [
   "Brown",
   "Curly",
   "Long",
   "Rectangle Face Shape",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: long curly brown hair with full volume and loose natural curls, falling past the shoulders. Tags: Brown, Curly, Long, Rectangle Face Shape, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0901",
  "title": "短微卷飞机头经典剪裁发型",
  "category": "短发",
  "tags": [
   "Classic",
   "Wavy",
   "Quiff",
   "Round Face Shape",
   "Scissor Cut",
   "Short",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: short wavy hair, brushed up into a quiff, with a scissor-cut finish, thick and dense, a classic style. Tags: Classic, Wavy, Quiff, Round Face Shape, Scissor Cut, Short, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0903",
  "title": "棕发短微卷飞机头经典细软发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Classic",
   "Fine",
   "Oval Face Shape",
   "Quiff",
   "Short",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: short wavy brown hair, brushed up into a quiff, fine and soft, a classic style. Tags: Brown, Classic, Fine, Oval Face Shape, Quiff, Short, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0904",
  "title": "黑发非洲卷寸头高渐变发型",
  "category": "寸头 Buzz Cut",
  "tags": [
   "Afro",
   "Beard",
   "Black",
   "Buzz Cut",
   "Round Face Shape",
   "Skin Fade"
  ],
  "prompt": "Men's hairstyle reference: black hair, in a full afro shape, cut very short all over, with a high fade, with a skin fade, worn with a beard. Tags: Afro, Beard, Black, Buzz Cut, Round Face Shape, Skin Fade. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0906",
  "title": "棕发长微卷浓密年代复古发型",
  "category": "长发",
  "tags": [
   "Brown",
   "Long",
   "Round Face Shape",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: long wavy brown hair, thick and dense, a vintage style. Tags: Brown, Long, Round Face Shape, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0908",
  "title": "棕发中长直层次经典发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Classic",
   "Fringe",
   "Medium",
   "Rectangle Face Shape",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight brown hair, with a fringe falling over the forehead, with layered ends, a classic style. Tags: Brown, Classic, Fringe, Medium, Rectangle Face Shape, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0909",
  "title": "灰发微卷飞机头纹理经典发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Classic",
   "Grey",
   "Quiff",
   "Texture",
   "Thick",
   "Triangle Face Shape",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: wavy grey hair, brushed up into a quiff, with light texture, thick and dense, a classic style. Tags: Classic, Grey, Quiff, Texture, Thick, Triangle Face Shape, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1257",
  "title": "棕发直后梳经典细软发型",
  "category": "其他发型",
  "tags": [
   "Brown",
   "Classic",
   "Fine",
   "Normal",
   "Round Face Shape",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: straight brown hair, brushed back off the face, fine and soft, a classic style. Tags: Brown, Classic, Fine, Normal, Round Face Shape, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0913",
  "title": "棕发卷侧分经典浓密发型",
  "category": "Side Part 侧分",
  "tags": [
   "Brown",
   "Classic",
   "Curly",
   "Side Part",
   "Square Face Shape",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: a short neat wavy side part in brown hair — thick brown hair with soft natural waves combed tidily to one side with a clean side part, short and neat all over with the ears fully uncovered and a classic polished finish. Tags: Brown, Classic, Curly, Side Part, Square Face Shape, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0915",
  "title": "棕发短卷狼尾剪裁现代感发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Curly",
   "Short",
   "Mullet",
   "Oval Face Shape",
   "Scissor Cut",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: a short modern mullet in brown hair — a short wavy, lightly curly scissor-cut top, short tidy sides, and only a short tail of hair at the nape, nothing reaching the shoulders. Tags: Brown, Curly, Short, Mullet, Oval Face Shape, Scissor Cut, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0917",
  "title": "短微卷法式碎盖纹理发型",
  "category": "短发",
  "tags": [
   "French Crop",
   "Fringe",
   "Round Face Shape",
   "Short",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: short wavy hair, in a French crop with a short textured fringe, with light texture. Tags: French Crop, Fringe, Round Face Shape, Short, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0919",
  "title": "棕发短微卷凌乱纹理剪裁发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Short",
   "Oval Face Shape",
   "Scissor Cut",
   "Texture",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: a short brown textured cut swept up and back — thick slightly wavy brown hair brushed upward and backward with the forehead fully clear, light natural texture and neat scissor-cut short sides. Tags: Brown, Short, Oval Face Shape, Scissor Cut, Texture, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0921",
  "title": "棕发微卷后梳经典浓密发型",
  "category": "其他发型",
  "tags": [
   "Brown",
   "Classic",
   "Rectangle Face Shape",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: wavy brown hair, brushed back off the face, thick and dense, a classic style. Tags: Brown, Classic, Rectangle Face Shape, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1258",
  "title": "棕发卷后梳纹理细软发型",
  "category": "其他发型",
  "tags": [
   "Brown",
   "Curly",
   "Fine",
   "Round Face Shape",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: curly brown hair, brushed back off the face, fine and soft, with light texture. Tags: Brown, Curly, Fine, Round Face Shape, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0924",
  "title": "棕发短卷飞机头纹理复古发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Curly",
   "Oval Face Shape",
   "Quiff",
   "Short",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: a short brown wavy quiff swept up at the front with only a slight gentle natural curl — mostly wavy rather than tightly curled — with a textured top and short tidy sides. Tags: Brown, Curly, Oval Face Shape, Quiff, Short, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0925",
  "title": "棕发微卷飞机头后梳剪裁发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Brown",
   "Grey",
   "Quiff",
   "Round Face Shape",
   "Scissor Cut",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: wavy brown hair, brushed up into a quiff, brushed back off the face, with a scissor-cut finish, thick and dense. Tags: Brown, Grey, Quiff, Round Face Shape, Scissor Cut, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0926",
  "title": "中长卷侧分浓密发型",
  "category": "中长发",
  "tags": [
   "Curly",
   "Medium",
   "Square Face Shape",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length curly hair, with a side part, thick and dense. Tags: Curly, Medium, Square Face Shape, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0927",
  "title": "长卷剪裁浓密发型",
  "category": "长发",
  "tags": [
   "Beard",
   "Curly",
   "Long",
   "Oval Face Shape",
   "Scissor Cut",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: long curly hair, with a scissor-cut finish, thick and dense, worn with a beard. Tags: Beard, Curly, Long, Oval Face Shape, Scissor Cut, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0929",
  "title": "黑发中长卷侧分纹理发型",
  "category": "中长发",
  "tags": [
   "Black",
   "Classic",
   "Curly",
   "Medium",
   "Side Part",
   "Square Face Shape",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length black curly hair reaching down to the ears and the nape — loose defined natural curls with soft waves, a gentle side part and a textured classic finish, clearly longer than a short crop. Tags: Black, Classic, Curly, Medium, Side Part, Square Face Shape, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0930",
  "title": "棕发长直后梳细软发型",
  "category": "长发",
  "tags": [
   "Brown",
   "Fine",
   "Long",
   "Oval Face Shape",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: long straight brown hair, brushed back off the face, fine and soft. Tags: Brown, Fine, Long, Oval Face Shape, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0932",
  "title": "染发短凌乱剪裁漂染发型",
  "category": "短发",
  "tags": [
   "Coloured Hair",
   "Scissor Cut",
   "Short",
   "Triangle Face Shape"
  ],
  "prompt": "Men's hairstyle reference: short dyed hair, with a scissor-cut finish, tousled. Tags: Coloured Hair, Scissor Cut, Short, Triangle Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0934",
  "title": "棕发短直飞机头碎盖平头",
  "category": "短发",
  "tags": [
   "Brown",
   "crop",
   "Oval Face Shape",
   "Quiff",
   "Short",
   "Straight",
   "Texture",
   "Thinning"
  ],
  "prompt": "Men's hairstyle reference: short straight brown hair, brushed up into a quiff, in a short crew cut, in a short textured crop, with light texture, thinning. Tags: Brown, crop, Oval Face Shape, Quiff, Short, Straight, Texture, Thinning. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0937",
  "title": "长微卷中分纹理剪裁发型",
  "category": "长发",
  "tags": [
   "Centre Part",
   "Long",
   "Rectangle Face Shape",
   "Scissor Cut",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: long wavy hair, with a centre part, with a scissor-cut finish, with light texture. Tags: Centre Part, Long, Rectangle Face Shape, Scissor Cut, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0938",
  "title": "中长卷渐变收尾凌乱经典发型",
  "category": "中长发",
  "tags": [
   "Classic",
   "Curly",
   "Medium",
   "Scissor Cut",
   "Square Face Shape",
   "taper",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length curly hair, with a tapered finish, with a scissor-cut finish, tousled, thick and dense, a classic style. Tags: Classic, Curly, Medium, Scissor Cut, Square Face Shape, taper, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0940",
  "title": "黑发短发际刻线寸头经典发型",
  "category": "短发",
  "tags": [
   "Black",
   "Buzz Cut",
   "Classic",
   "Oval Face Shape",
   "Short"
  ],
  "prompt": "Men's hairstyle reference: short black hair, cut very short all over, with a shaved line design at the hairline, a classic style. Tags: Black, Buzz Cut, Classic, Oval Face Shape, Short. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0942",
  "title": "漂染金发非洲卷寸头纹理发型",
  "category": "寸头 Buzz Cut",
  "tags": [
   "Afro",
   "Blonde",
   "Buzz Cut",
   "Dyed",
   "Oval Face Shape",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: a very short afro buzz cut dyed platinum blonde — tight short coils bleached bright platinum blonde evenly all over the whole head, at close-cropped buzz length with visible afro texture. Tags: Afro, Blonde, Buzz Cut, Dyed, Oval Face Shape, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0943",
  "title": "中长直飞机头侧分渐变收尾发型",
  "category": "中长发",
  "tags": [
   "Diamond Face Shape",
   "Medium",
   "Quiff",
   "Scissor Cut",
   "Side Part",
   "Straight",
   "taper",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight hair, brushed up into a quiff, with a side part, with a tapered finish, with a scissor-cut finish, with light texture. Tags: Diamond Face Shape, Medium, Quiff, Scissor Cut, Side Part, Straight, taper, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0944",
  "title": "灰发美人尖后梳经典发型",
  "category": "其他发型",
  "tags": [
   "Classic",
   "Grey",
   "Round Face Shape",
   "Widow's Peak"
  ],
  "prompt": "Men's hairstyle reference: grey hair, with a widow's peak, brushed back off the face, a classic style. Tags: Classic, Grey, Round Face Shape, Widow's Peak. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0946",
  "title": "灰发蓬巴杜飞机头经典发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Classic",
   "Grey",
   "Pompadour",
   "Quiff",
   "Rectangle Face Shape",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: grey hair, swept up into a pompadour, brushed up into a quiff, thick and dense, a classic style. Tags: Classic, Grey, Pompadour, Quiff, Rectangle Face Shape, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0947",
  "title": "棕发凯撒头高渐变寸头",
  "category": "寸头 Buzz Cut",
  "tags": [
   "Brown",
   "Buzz Cut",
   "Fade",
   "Fringe",
   "Round Face Shape"
  ],
  "prompt": "Men's hairstyle reference: brown hair, in a Caesar cut with a short straight fringe, cut very short all over, with a high fade. Tags: Brown, Buzz Cut, Fade, Fringe, Round Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0949",
  "title": "金发纹理细软发型",
  "category": "其他发型",
  "tags": [
   "Blonde",
   "Fine",
   "Oval Face Shape",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: blond hair, fine and soft, with light texture. Tags: Blonde, Fine, Oval Face Shape, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0951",
  "title": "红发短直稀疏经典剪裁发型",
  "category": "短发",
  "tags": [
   "Classic",
   "Fine",
   "Round Face Shape",
   "Scissor Cut",
   "Short",
   "Straight",
   "Thinning",
   "Red"
  ],
  "prompt": "Men's hairstyle reference: short straight red hair, with a scissor-cut finish, thinning, fine and soft, a classic style. Tags: Classic, Fine, Round Face Shape, Scissor Cut, Short, Straight, Thinning, Red. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0953",
  "title": "中长直侧分经典剪裁发型",
  "category": "中长发",
  "tags": [
   "Classic",
   "Diamond Face Shape",
   "Medium",
   "Scissor Cut",
   "Side Part",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight hair, with a side part, with a scissor-cut finish, a classic style. Tags: Classic, Diamond Face Shape, Medium, Scissor Cut, Side Part, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0954",
  "title": "棕发中长卷后梳纹理剪裁发型",
  "category": "中长发",
  "tags": [
   "Curly",
   "Scissor Cut",
   "Medium",
   "Square Face Shape",
   "Texture",
   "Thick",
   "Brown"
  ],
  "prompt": "Men's hairstyle reference: medium-length brown curls slicked back — thick, dense natural curls combed back away from the face, long enough to fall down past both ears and reach the nape, with a textured scissor-cut finish and full-length sides, no fade and no short clipped sides. Tags: Curly, Scissor Cut, Medium, Square Face Shape, Texture, Thick, Brown. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0955",
  "title": "棕发短卷纹理复古浓密发型",
  "category": "短发",
  "tags": [
   "90s Throwback",
   "Brown",
   "Curly",
   "Round Face Shape",
   "Texture",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: short tight curls in medium-brown hair — thick dense small curls kept short all over in a retro textured cut, ending above the ears with neat short sides; the hair is brown rather than blonde and the curls tight rather than long and loose. Tags: 90s Throwback, Brown, Curly, Round Face Shape, Texture, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0956",
  "title": "黑发非洲卷低渐变经典发型",
  "category": "Afro 非洲卷",
  "tags": [
   "Afro",
   "Black",
   "Classic",
   "Oval Face Shape",
   "taper"
  ],
  "prompt": "Men's hairstyle reference: a short tapered afro in black hair with a low fade — a compact afro kept short and close to the head with only modest height on top, tapering down into a low fade at the sides and back, not a tall full rounded afro. Tags: Afro, Black, Classic, Oval Face Shape, taper. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0958",
  "title": "中长帘式刘海中分复古发型",
  "category": "中长发",
  "tags": [
   "90s Throwback",
   "Centre Part",
   "Medium",
   "Oval Face Shape",
   "Scissor Cut"
  ],
  "prompt": "Men's hairstyle reference: medium-length hair, with a curtain fringe parted in the middle, with a centre part, with a scissor-cut finish, a 90s throwback style. Tags: 90s Throwback, Centre Part, Medium, Oval Face Shape, Scissor Cut. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0959",
  "title": "黑发短刺头纹理粗硬发型",
  "category": "短发",
  "tags": [
   "Black",
   "Coarse",
   "Straight",
   "Triangle Face Shape",
   "Short",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: a short spiky textured cut in coarse black straight hair — short spikes standing up across the top with piecey texture, the fringe swept up off the forehead so the forehead is fully exposed, with short neat sides and no fringe falling over the forehead. Tags: Black, Coarse, Straight, Triangle Face Shape, Short, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1259",
  "title": "黑发短卷渐变收尾纹理经典发型",
  "category": "短发",
  "tags": [
   "Black",
   "Classic",
   "Curly",
   "Fade",
   "Short",
   "taper",
   "Texture",
   "Triangle Face Shape",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: short curly black hair, with a tapered finish, with a fade, with light texture, a classic style. Tags: Black, Classic, Curly, Fade, Short, taper, Texture, Triangle Face Shape, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0962",
  "title": "黑发短卷纹理剪裁发型",
  "category": "短发",
  "tags": [
   "Black",
   "Curly",
   "Oval Face Shape",
   "Scissor Cut",
   "Short",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: short curly black hair, with a scissor-cut finish, with light texture. Tags: Black, Curly, Oval Face Shape, Scissor Cut, Short, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0963",
  "title": "灰发短直渐变收尾纹理发型",
  "category": "短发",
  "tags": [
   "Straight",
   "Grey",
   "Short",
   "Square Face Shape",
   "taper",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: a short textured cut in grey hair — straight to slightly wavy grey hair combed neatly with light natural texture, short on top with a tapered finish at the sides, groomed and tidy, not curly. Tags: Straight, Grey, Short, Square Face Shape, taper, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1268",
  "title": "黑发非洲卷纹理经典发型",
  "category": "Afro 非洲卷",
  "tags": [
   "Afro",
   "Black",
   "Classic",
   "Oval Face Shape",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: a short mini afro in black hair — a small, low, compact afro with tight natural texture kept close to the head, only a little height on top and short neat sides, not a tall full afro. Tags: Afro, Black, Classic, Oval Face Shape, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0966",
  "title": "黑发短寸头低渐变发型",
  "category": "寸头 Buzz Cut",
  "tags": [
   "Black",
   "Fade",
   "Oval Face Shape",
   "Buzz Cut",
   "Short"
  ],
  "prompt": "Men's hairstyle reference: a very short close crop in black hair with a low fade — the top cropped extremely short and close to the scalp at near buzz length with minimal height, blended into a low fade at the sides and back. Tags: Black, Fade, Oval Face Shape, Buzz Cut, Short. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0968",
  "title": "黑发短法式碎盖侧铲纹理发型",
  "category": "短发",
  "tags": [
   "Black",
   "Fine",
   "French Crop",
   "Fringe",
   "Long Face Shape",
   "Scissor Cut",
   "Short",
   "Undercut"
  ],
  "prompt": "Men's hairstyle reference: a short black French crop with a textured top and an undercut — jet-black fine hair in a short choppy fringe crop, the sides shaved in a sharp undercut; the colour is black, not brown. Tags: Black, Fine, French Crop, Fringe, Long Face Shape, Scissor Cut, Short, Undercut. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0969",
  "title": "棕发中长微卷飞机头纹理经典发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Classic",
   "Grey",
   "Medium",
   "Normal",
   "Quiff",
   "Rectangle Face Shape",
   "Texture",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length wavy brown hair, brushed up into a quiff, with light texture, thick and dense, a classic style. Tags: Brown, Classic, Grey, Medium, Normal, Quiff, Rectangle Face Shape, Texture, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0970",
  "title": "黑发短飞机头平头经典发型",
  "category": "短发",
  "tags": [
   "Black",
   "Classic",
   "Quiff",
   "Scissor Cut",
   "Short"
  ],
  "prompt": "Men's hairstyle reference: a short black crew cut with a quiff — a classic short crew cut with the front lifted into a modest neat quiff and short tapered sides; the colour is black, not brown. Tags: Black, Classic, Quiff, Scissor Cut, Short. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0971",
  "title": "棕发短直蓬巴杜高渐变纹理发型",
  "category": "短发",
  "tags": [
   "Beard",
   "Brown",
   "Fade",
   "Fine",
   "Pompadour",
   "Short",
   "Skin Fade",
   "Square Face Shape",
   "Straight",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: short straight brown hair, swept up into a pompadour, with a high fade, with a skin fade, with light texture, fine and soft, worn with a beard. Tags: Beard, Brown, Fade, Fine, Pompadour, Short, Skin Fade, Square Face Shape, Straight, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0972",
  "title": "黑发短直飞机头纹理发型",
  "category": "短发",
  "tags": [
   "Asian",
   "Black",
   "Classic",
   "Normal",
   "Quiff",
   "Rectangle Face Shape",
   "Texture",
   "Thick",
   "Short",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: a short classic back-and-sides cut in thick black straight hair — short neat sides and back with a short textured top, the fringe brushed up off the forehead into a small neat quiff and nothing falling down over the forehead. Tags: Asian, Black, Classic, Normal, Quiff, Rectangle Face Shape, Texture, Thick, Short, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1260",
  "title": "金发短直后梳漂染发型",
  "category": "短发",
  "tags": [
   "Blonde",
   "Dyed",
   "Normal",
   "Rectangle Face Shape",
   "Short",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: a short bleached-blonde cut — straight to slightly wavy hair dyed pale bleached blonde, combed back away from the face with the forehead exposed and short neat sides, a smooth combed finish, not curly. Tags: Blonde, Dyed, Normal, Rectangle Face Shape, Short, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1261",
  "title": "棕发中长飞机头渐变收尾经典发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Classic",
   "Medium",
   "Quiff",
   "Rectangle Face Shape",
   "taper"
  ],
  "prompt": "Men's hairstyle reference: medium-length brown hair, brushed up into a quiff, with a tapered finish, a classic style. Tags: Brown, Classic, Medium, Quiff, Rectangle Face Shape, taper. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0975",
  "title": "灰发中长狼尾飞机头渐变发型",
  "category": "中长发",
  "tags": [
   "Fade",
   "Fine",
   "Grey",
   "Medium",
   "Mullet",
   "Oval Face Shape",
   "Quiff",
   "Thinning"
  ],
  "prompt": "Men's hairstyle reference: medium-length grey hair, brushed up into a quiff, with a mullet tail at the back, with a fade, fine and soft, thinning. Tags: Fade, Fine, Grey, Medium, Mullet, Oval Face Shape, Quiff, Thinning. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0976",
  "title": "灰发莫西干狼尾飞机头",
  "category": "Quiff 飞机头",
  "tags": [
   "Fine",
   "Grey",
   "Mohawk",
   "Mullet",
   "Quiff",
   "Round Face Shape",
   "Texture",
   "Thinning"
  ],
  "prompt": "Men's hairstyle reference: grey hair, brushed up into a quiff, with a mohawk strip, with a mullet tail at the back, fine and soft, with light texture, thinning. Tags: Fine, Grey, Mohawk, Mullet, Quiff, Round Face Shape, Texture, Thinning. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0978",
  "title": "棕发短直平头低渐变纹理发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Dyed",
   "Fade",
   "Oval Face Shape",
   "Short",
   "Straight",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: short straight dyed brown hair, in a short crew cut, with a low fade, with light texture. Tags: Brown, Dyed, Fade, Oval Face Shape, Short, Straight, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0980",
  "title": "光头寸头经典发型",
  "category": "寸头 Buzz Cut",
  "tags": [
   "Buzz Cut",
   "Classic",
   "Oval Face Shape",
   "Shaved Head"
  ],
  "prompt": "Men's hairstyle reference: a shaved head, very short buzzed hair all over, a classic style. Tags: Buzz Cut, Classic, Oval Face Shape, Shaved Head. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0982",
  "title": "直飞机头渐变收尾经典发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Classic",
   "Normal",
   "Quiff",
   "Rectangle Face Shape",
   "Straight",
   "taper"
  ],
  "prompt": "Men's hairstyle reference: straight hair, brushed up into a quiff, with a tapered finish, a classic style. Tags: Classic, Normal, Quiff, Rectangle Face Shape, Straight, taper. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0983",
  "title": "棕发短凌乱纹理碎盖发型",
  "category": "短发",
  "tags": [
   "Fine",
   "Short",
   "Square Face Shape",
   "Straight",
   "Texture",
   "Brown"
  ],
  "prompt": "Men's hairstyle reference: a short textured crop in fine brown straight hair — a short messy textured top with a short choppy fringe and short tidy sides, the ears fully visible; brown and short, not long shaggy black hair covering the ears. Tags: Fine, Short, Square Face Shape, Straight, Texture, Brown. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0985",
  "title": "染发短刺头挑染纹理发型",
  "category": "短发",
  "tags": [
   "Short",
   "Square Face Shape",
   "Texture",
   "Brown",
   "Dyed"
  ],
  "prompt": "Men's hairstyle reference: a short spiky textured cut with blond highlights — short brown hair with clearly visible dyed blond highlight streaks through the spiky textured top, piecey spikes standing up and short neat sides. Tags: Short, Square Face Shape, Texture, Brown, Dyed. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0986",
  "title": "棕发直凌乱纹理细软发型",
  "category": "其他发型",
  "tags": [
   "Brown",
   "Fine",
   "Square Face Shape",
   "Straight",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: straight brown hair, tousled, fine and soft, with light texture. Tags: Brown, Fine, Square Face Shape, Straight, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0988",
  "title": "棕发短刺头纹理经典剪裁发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Classic",
   "Scissor Cut",
   "Square Face Shape",
   "Texture",
   "Thick",
   "Short"
  ],
  "prompt": "Men's hairstyle reference: a short spiky tousled crop in thick brown hair, swept upward — messy textured spikes brushed up and back with scissor-cut sides and the forehead fully exposed, with no straight fringe. Tags: Brown, Classic, Scissor Cut, Square Face Shape, Texture, Thick, Short. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0990",
  "title": "金发直刘海刺头纹理发型",
  "category": "其他发型",
  "tags": [
   "Blonde",
   "Dyed",
   "Square Face Shape",
   "Straight",
   "Texture",
   "Fringe"
  ],
  "prompt": "Men's hairstyle reference: straight dyed blond hair, with a fringe falling over the forehead, styled up in short spikes, with light texture. Tags: Blonde, Dyed, Square Face Shape, Straight, Texture, Fringe. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0991",
  "title": "中长飞机头纹理细软发型",
  "category": "中长发",
  "tags": [
   "Fine",
   "Medium",
   "Oval Face Shape",
   "Quiff",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: medium-length hair, brushed up into a quiff, fine and soft, with light texture. Tags: Fine, Medium, Oval Face Shape, Quiff, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0995",
  "title": "棕发中长侧分后梳经典发型",
  "category": "中长发",
  "tags": [
   "Medium",
   "Oval Face Shape",
   "Brown"
  ],
  "prompt": "Men's hairstyle reference: medium-length brown wavy hair with a high side part — the longer wavy top swept back and to the side from a distinct high side parting, soft natural waves reaching the ears and a classic groomed finish; brown and wavy rather than black. Tags: Medium, Oval Face Shape, Brown. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m0999",
  "title": "中长飞机头纹理细软发型",
  "category": "中长发",
  "tags": [
   "Fine",
   "Medium",
   "Oval Face Shape",
   "Quiff",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: medium-length hair, brushed up into a quiff, fine and soft, with light texture. Tags: Fine, Medium, Oval Face Shape, Quiff, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1004",
  "title": "中长飞机头细软发型",
  "category": "中长发",
  "tags": [
   "Fine",
   "Medium",
   "Oval Face Shape",
   "Quiff"
  ],
  "prompt": "Men's hairstyle reference: medium-length hair, brushed up into a quiff, fine and soft. Tags: Fine, Medium, Oval Face Shape, Quiff. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1007",
  "title": "中长侧分细软发型",
  "category": "中长发",
  "tags": [
   "Fine",
   "Medium",
   "Oval Face Shape"
  ],
  "prompt": "Men's hairstyle reference: medium-length fine brown wavy hair with a high side part — fine soft hair of medium length swept back from a distinct high side parting, gentle natural waves reaching down to the ears and a natural classic finish; brown, wavy and medium length rather than black and short. Tags: Fine, Medium, Oval Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1011",
  "title": "棕发短微卷侧扫后梳发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Curly",
   "Fine",
   "Round Face Shape",
   "Wavy",
   "Short"
  ],
  "prompt": "Men's hairstyle reference: a short loose curly sweep-over in fine brown hair — loose soft curls and waves on top swept back, up and over to one side with the forehead fully exposed and short neat sides; the curls are loose rather than tight and falling forward. Tags: Brown, Curly, Fine, Round Face Shape, Wavy, Short. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1013",
  "title": "金发短寸头漂染发型",
  "category": "短发",
  "tags": [
   "Blonde",
   "Buzz Cut",
   "Rectangle Face Shape",
   "Short",
   "Dyed"
  ],
  "prompt": "Men's hairstyle reference: short dyed blond hair, cut very short all over. Tags: Blonde, Buzz Cut, Rectangle Face Shape, Short, Dyed. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1015",
  "title": "棕发直寸头平头渐变收尾发型",
  "category": "寸头 Buzz Cut",
  "tags": [
   "Brown",
   "Buzz Cut",
   "Classic",
   "Oval Face Shape",
   "Straight",
   "taper"
  ],
  "prompt": "Men's hairstyle reference: straight brown hair, cut very short all over, in a short crew cut, with a tapered finish, a classic style. Tags: Brown, Buzz Cut, Classic, Oval Face Shape, Straight, taper. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1017",
  "title": "黑发直侧分渐变收尾经典发型",
  "category": "Taper 渐层",
  "tags": [
   "Asian",
   "Black",
   "Classic",
   "Normal",
   "Round Face Shape",
   "Straight",
   "taper"
  ],
  "prompt": "Men's hairstyle reference: straight black hair, with a side part, with a tapered finish, a classic style. Tags: Asian, Black, Classic, Normal, Round Face Shape, Straight, taper. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1018",
  "title": "棕发中长飞机头后梳复古经典浓密发型",
  "category": "中长发",
  "tags": [
   "90s Throwback",
   "Brown",
   "Classic",
   "Medium",
   "Quiff",
   "Rectangle Face Shape",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: medium-length brown hair, brushed up into a quiff, brushed back off the face, thick and dense, a classic style, a 90s throwback style. Tags: 90s Throwback, Brown, Classic, Medium, Quiff, Rectangle Face Shape, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1019",
  "title": "棕发中长卷断层层次发型",
  "category": "中长发",
  "tags": [
   "Curly",
   "Diamond Face Shape",
   "Medium",
   "Brown"
  ],
  "prompt": "Men's hairstyle reference: medium-length brown curly hair with layered, disconnected layers — natural defined curls of medium length ending clearly above the shoulders, around jaw to neck length at the longest, with visible layered texture, not past the shoulders. Tags: Curly, Diamond Face Shape, Medium, Brown. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1020",
  "title": "灰发短美人尖纹理发型",
  "category": "短发",
  "tags": [
   "Grey",
   "Short",
   "Square Face Shape",
   "Texture",
   "Widow's Peak"
  ],
  "prompt": "Men's hairstyle reference: short grey hair, with a widow's peak, with light texture. Tags: Grey, Short, Square Face Shape, Texture, Widow's Peak. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1262",
  "title": "直飞机头后梳剪裁发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Fine",
   "Quiff",
   "Receding",
   "Round Face Shape",
   "Scissor Cut",
   "Straight",
   "Thinning"
  ],
  "prompt": "Men's hairstyle reference: straight hair, brushed up into a quiff, brushed back off the face, with a scissor-cut finish, fine and soft, thinning, with a receding hairline. Tags: Fine, Quiff, Receding, Round Face Shape, Scissor Cut, Straight, Thinning. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1023",
  "title": "棕发短微卷后梳渐变收尾发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Short",
   "Oval Face Shape",
   "taper",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: short wavy brown hair, brushed back off the face, with a tapered finish, thick and dense. Tags: Brown, Short, Oval Face Shape, taper, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1025",
  "title": "金发短微卷纹理挑染发型",
  "category": "短发",
  "tags": [
   "Blonde",
   "Dyed",
   "Short",
   "Oval Face Shape",
   "Wavy",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: a short-to-medium highlighted textured cut in blond hair — blond hair with lighter dyed highlight streaks, a gently wavy textured top of short-medium length ending well above the jaw, ears fully visible and short tidy sides, no centre parting; not a medium-long centre-parted style reaching the jaw and neck. Tags: Blonde, Dyed, Short, Oval Face Shape, Wavy, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1027",
  "title": "金发短纹理挑染发型",
  "category": "短发",
  "tags": [
   "Blonde",
   "Dyed",
   "Oval Face Shape",
   "Short",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: short dyed blond hair, with highlights, with light texture. Tags: Blonde, Dyed, Oval Face Shape, Short, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1030",
  "title": "直渐变收尾纹理发型",
  "category": "Fade 渐变",
  "tags": [
   "Fade",
   "Normal",
   "Oval Face Shape",
   "Straight",
   "taper"
  ],
  "prompt": "Men's hairstyle reference: a short textured straight cut in blond to light brown hair — short straight hair with light texture on top and a clean tapered fade finish at the sides and back, ears fully visible; the hair is blond/light brown, not black. Tags: Fade, Normal, Oval Face Shape, Straight, taper. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1263",
  "title": "棕发短直侧分正式款",
  "category": "短发",
  "tags": [
   "Diamond Face Shape",
   "Short",
   "Straight",
   "Thick",
   "Brown"
  ],
  "prompt": "Men's hairstyle reference: a short formal cut in thick brown straight hair — a neat side parting with the top combed tidily to the side and a short back and sides, a clean classic formal style with the ears fully visible; short and formal, not medium-long and centre-parted. Tags: Diamond Face Shape, Short, Straight, Thick, Brown. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1032",
  "title": "棕发中长飞机头纹理经典发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Classic",
   "Medium",
   "Oval Face Shape",
   "Quiff",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: medium-length brown hair, brushed up into a quiff, with light texture, a classic style. Tags: Brown, Classic, Medium, Oval Face Shape, Quiff, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1034",
  "title": "棕发直平头低渐变经典发型",
  "category": "Fade 渐变",
  "tags": [
   "Brown",
   "Classic",
   "Fade",
   "Round Face Shape",
   "Straight",
   "Thinning"
  ],
  "prompt": "Men's hairstyle reference: straight brown hair, in a short crew cut, with a low fade, thinning, a classic style. Tags: Brown, Classic, Fade, Round Face Shape, Straight, Thinning. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1036",
  "title": "凯撒头凌乱复古发型",
  "category": "Fringe 刘海",
  "tags": [
   "90s Throwback",
   "Classic",
   "Fine",
   "Fringe",
   "Oval Face Shape"
  ],
  "prompt": "Men's hairstyle reference: a Caesar cut, with a fringe falling over the forehead, tousled, fine and soft, a 90s throwback style, a classic style. Tags: 90s Throwback, Classic, Fine, Fringe, Oval Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1037",
  "title": "棕发短直长刘海纹理发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Fine",
   "Short",
   "Rectangle Face Shape",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: a short cut in fine light brown straight hair with a short straight fringe — the fringe cut straight across the forehead and kept short, the rest of the hair short and neat with short sides and the ears visible; light brown and short, not medium-long blond hair to the jaw with a long fringe. Tags: Brown, Fine, Short, Rectangle Face Shape, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1038",
  "title": "短直飞机头侧分经典发型",
  "category": "短发",
  "tags": [
   "Classic",
   "Quiff",
   "Rectangle Face Shape",
   "Scissor Cut",
   "Short",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: short straight hair, brushed up into a quiff, with a side part, with a scissor-cut finish, a classic style. Tags: Classic, Quiff, Rectangle Face Shape, Scissor Cut, Short, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1264",
  "title": "金发中长中分复古发型",
  "category": "中长发",
  "tags": [
   "90s Throwback",
   "Blonde",
   "Dyed",
   "Medium",
   "Oval Face Shape"
  ],
  "prompt": "Men's hairstyle reference: medium-length blond hair with a centre parting in a 90s style — blond hair parted in the middle, falling on both sides and ending at jaw level, covering the ears, clearly not past the shoulders. Tags: 90s Throwback, Blonde, Dyed, Medium, Oval Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1040",
  "title": "棕发中长直中分细软发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Fine",
   "Medium",
   "Round Face Shape",
   "Straight",
   "Centre Part"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight brown hair, with a centre part, fine and soft. Tags: Brown, Fine, Medium, Round Face Shape, Straight, Centre Part. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1042",
  "title": "金发长直中分细软发型",
  "category": "长发",
  "tags": [
   "Beard",
   "Blonde",
   "Fine",
   "Round Face Shape",
   "Scissor Cut",
   "Straight",
   "Long"
  ],
  "prompt": "Men's hairstyle reference: long straight fine blond hair with a middle parting, worn with a short beard — fine blond hair parted in the centre and falling straight down well past the shoulders on both sides, a natural scissor-cut finish; long and centre-parted, not a short side-parted cut. Tags: Beard, Blonde, Fine, Round Face Shape, Scissor Cut, Straight, Long. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1044",
  "title": "金发短寸头细软稀疏发型",
  "category": "短发",
  "tags": [
   "Blonde",
   "Buzz Cut",
   "Coloured Hair",
   "Dyed",
   "Fine",
   "Round Face Shape",
   "Short",
   "Thinning"
  ],
  "prompt": "Men's hairstyle reference: short dyed blond hair, cut very short all over, fine and soft, thinning. Tags: Blonde, Buzz Cut, Coloured Hair, Dyed, Fine, Round Face Shape, Short, Thinning. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1046",
  "title": "棕发短寸头细软稀疏发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Buzz Cut",
   "Fine",
   "Normal",
   "Rectangle Face Shape",
   "Short",
   "Thinning"
  ],
  "prompt": "Men's hairstyle reference: short brown hair, cut very short all over, fine and soft, thinning. Tags: Brown, Buzz Cut, Fine, Normal, Rectangle Face Shape, Short, Thinning. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1047",
  "title": "棕发短微卷高渐变浓密发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Oval Face Shape",
   "Thick",
   "Wavy",
   "Short"
  ],
  "prompt": "Men's hairstyle reference: loose wavy hair with a high fade in thick light brown hair — loose soft waves with natural volume on top and a clean high fade at the sides and back, ears fully visible; the waves are loose and the colour light brown, not tight blond curls on top. Tags: Brown, Oval Face Shape, Thick, Wavy, Short. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1049",
  "title": "短直平头纹理经典发型",
  "category": "短发",
  "tags": [
   "Classic",
   "Fine",
   "Short",
   "Straight",
   "Texture",
   "Triangle Face Shape"
  ],
  "prompt": "Men's hairstyle reference: a classic crew cut in salt-and-pepper grey-brown hair — short straight fine hair with light texture in an even grey-brown mix, a classic short crew shape with neat short sides and the ears fully visible; grey-brown, not black. Tags: Classic, Fine, Short, Straight, Texture, Triangle Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1050",
  "title": "金发短直粗硬漂染发型",
  "category": "短发",
  "tags": [
   "Asian",
   "Blonde",
   "Coarse",
   "Dyed",
   "Short",
   "Straight",
   "Triangle Face Shape"
  ],
  "prompt": "Men's hairstyle reference: a short bleached-blonde cut with a spiky textured top — coarse straight hair dyed pale bleach blonde, short spikes standing up with strong piecey texture across the top and short neat sides; bleach blond and spiky, not reddish-brown/copper with a flat straight top. Tags: Asian, Blonde, Coarse, Dyed, Short, Straight, Triangle Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1051",
  "title": "棕发短直平头纹理经典发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Classic",
   "Round Face Shape",
   "Short",
   "Straight",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: a longer textured crew cut in thick brown straight hair — a classic crew shape with clearly visible length and texture on top, several centimetres long, with short neat tapered sides and the ears fully visible; brown with a longer top, not a black near-buzz cut. Tags: Brown, Classic, Round Face Shape, Short, Straight, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1052",
  "title": "黑发卷纹理浓密发型",
  "category": "其他发型",
  "tags": [
   "Black",
   "Curly",
   "Oval Face Shape",
   "Texture",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: curly black hair, thick and dense, with light texture. Tags: Black, Curly, Oval Face Shape, Texture, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1054",
  "title": "染发中长狼尾纹理剪裁发型",
  "category": "中长发",
  "tags": [
   "Diamond Face Shape",
   "Dyed",
   "Medium",
   "Mullet",
   "Scissor Cut",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: medium-length dyed hair, with a mullet tail at the back, with a scissor-cut finish, with light texture. Tags: Diamond Face Shape, Dyed, Medium, Mullet, Scissor Cut, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1055",
  "title": "棕发短平头高渐变纹理发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Classic",
   "Short",
   "Square Face Shape",
   "Texture",
   "Fade"
  ],
  "prompt": "Men's hairstyle reference: short brown hair, in a short crew cut, with a high fade, with light texture, a classic style. Tags: Brown, Classic, Short, Square Face Shape, Texture, Fade. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1056",
  "title": "中长中分复古浓密发型",
  "category": "中长发",
  "tags": [
   "90s Throwback",
   "Centre Part",
   "Fringe",
   "Medium",
   "Square Face Shape",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: medium-length hair, with a centre part, with a fringe falling over the forehead, thick and dense, a 90s throwback style. Tags: 90s Throwback, Centre Part, Fringe, Medium, Square Face Shape, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1057",
  "title": "棕发短刘海渐变收尾经典发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Classic",
   "Oval Face Shape",
   "Short",
   "taper",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: a short classic crop in thick brown hair with a tapered finish — a short textured top whose short fringe is swept up and back so the forehead is fully exposed, nothing falling down over the forehead in a straight bowl-like fringe, with neat tapered sides. Tags: Brown, Classic, Oval Face Shape, Short, taper, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1059",
  "title": "棕发直后梳复古经典发型",
  "category": "其他发型",
  "tags": [
   "90s Throwback",
   "Beard",
   "Brown",
   "Classic",
   "Oval Face Shape",
   "Straight",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: straight brown hair, brushed back off the face, thick and dense, a classic style, a 90s throwback style, worn with a beard. Tags: 90s Throwback, Beard, Brown, Classic, Oval Face Shape, Straight, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1061",
  "title": "黑发短直刘海刺头纹理发型",
  "category": "短发",
  "tags": [
   "Black",
   "Fringe",
   "Short",
   "Oval Face Shape",
   "Straight",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: a short spiky crop in thick black straight hair — short textured spikes standing up across the whole top including a short spiky fringe at the front hairline, with short neat sides; the top is short and spiky, not a longer top with a straight fringe falling to the eyebrows. Tags: Black, Fringe, Short, Oval Face Shape, Straight, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1265",
  "title": "棕发卷飞机头经典浓密发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Brown",
   "Classic",
   "Curly",
   "Quiff",
   "Rectangle Face Shape",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: curly brown hair, brushed up into a quiff, thick and dense, a classic style. Tags: Brown, Classic, Curly, Quiff, Rectangle Face Shape, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1063",
  "title": "棕发短纹理平头经典发型",
  "category": "短发",
  "tags": [
   "Classic",
   "Brown",
   "Round Face Shape",
   "Short",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: a longer textured crew cut in brown hair greying only at the temples and sides — the top clearly brown with visible length and texture in a classic crew shape, grey hair appearing only around the temples and sideburns; not fully silver-grey and not buzz-short. Tags: Classic, Brown, Round Face Shape, Short, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1065",
  "title": "染发短非洲卷纹理发型",
  "category": "短发",
  "tags": [
   "Afro",
   "Diamond Face Shape",
   "Dyed",
   "Short",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: a short curly crop in light brown to blond dyed afro-textured hair — tight natural curls kept very short and close to the head in a low compact crop with only slight height on top and short neat sides; light brown/blond, not a copper-red fuller afro. Tags: Afro, Diamond Face Shape, Dyed, Short, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1066",
  "title": "棕发中长微卷后梳浓密发型",
  "category": "中长发",
  "tags": [
   "Medium",
   "Thick",
   "Triangle Face Shape",
   "Wavy",
   "Brown"
  ],
  "prompt": "Men's hairstyle reference: medium-length loose wavy hair swept back in thick brown hair — loose open waves combed back away from the face with the forehead fully exposed, thick and full, reaching the ears and nape at the sides; loose waves swept back, not tight curls falling forward to the jaw. Tags: Medium, Thick, Triangle Face Shape, Wavy, Brown. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1067",
  "title": "棕发中长微卷后梳浓密发型",
  "category": "中长发",
  "tags": [
   "Rectangle Face Shape",
   "Thick",
   "Wavy",
   "Brown",
   "Medium"
  ],
  "prompt": "Men's hairstyle reference: medium-length hair in longer loose wavy curls in thick brown hair — generous loose waves and soft curls with natural volume falling around the head, reaching below the ears toward the jaw and nape; longer and looser, not medium-length tight curls. Tags: Rectangle Face Shape, Thick, Wavy, Brown, Medium. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1068",
  "title": "棕发中长波浪飞机头蓬松经典发型",
  "category": "中长发",
  "tags": [
   "Classic",
   "Oval Face Shape",
   "Quiff",
   "Thick",
   "Volume",
   "Wavy",
   "Brown",
   "Medium"
  ],
  "prompt": "Men's hairstyle reference: medium-length wavy brown hair, brushed up into a quiff, with strong volume, thick and dense, a classic style. Tags: Classic, Oval Face Shape, Quiff, Thick, Volume, Wavy, Brown, Medium. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1070",
  "title": "棕发短微卷渐变收尾纹理发型",
  "category": "Taper 渐层",
  "tags": [
   "Brown",
   "Square Face Shape",
   "taper",
   "Texture",
   "Wavy",
   "Short"
  ],
  "prompt": "Men's hairstyle reference: a short wavy textured taper cut in brown hair — the top short and fairly flat with soft loose waves swept forward and low volume, neatly tapered short sides with the ears fully visible; the top is short and flat, not tall and not tightly curled. Tags: Brown, Square Face Shape, taper, Texture, Wavy, Short. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1072",
  "title": "黑发直帘式刘海浓密发型",
  "category": "其他发型",
  "tags": [
   "Asian",
   "Black",
   "Round Face Shape",
   "Straight",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: straight black hair, with a curtain fringe parted in the middle, thick and dense. Tags: Asian, Black, Round Face Shape, Straight, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1074",
  "title": "中长直刘海摩登发型",
  "category": "中长发",
  "tags": [
   "Medium",
   "Mod",
   "Normal",
   "Round Face Shape",
   "Fringe",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: a medium-length mod haircut in dark brown, mostly straight hair — a straight fringe cut straight across the forehead, fairly straight smooth hair in a rounded mod shape of medium length covering the tops of the ears; not wavy and not side-swept. Tags: Medium, Mod, Normal, Round Face Shape, Fringe, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1075",
  "title": "短摩登发型",
  "category": "短发",
  "tags": [
   "Mod",
   "Round Face Shape",
   "Short"
  ],
  "prompt": "Men's hairstyle reference: a short mod haircut in dark brown hair — a choppy, piecey textured fringe worn forward over the forehead, the top fluffy, rough and tousled with visible texture and volume, and short tidy sides; not a smooth side-parted cut. Tags: Mod, Round Face Shape, Short. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1077",
  "title": "短直狼尾纹理发型",
  "category": "短发",
  "tags": [
   "Mullet",
   "Normal",
   "Short",
   "Straight",
   "Triangle Face Shape"
  ],
  "prompt": "Men's hairstyle reference: short straight hair, with a mullet tail at the back, with light texture. Tags: Mullet, Normal, Short, Straight, Triangle Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1078",
  "title": "黑发飞机头经典浓密发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Asian Hair",
   "Black",
   "Classic",
   "Quiff",
   "Round Face Shape",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: black hair, brushed up into a quiff, thick and dense, a classic style. Tags: Asian Hair, Black, Classic, Quiff, Round Face Shape, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1080",
  "title": "黑发直贴皮渐变纹理发型",
  "category": "Fade 渐变",
  "tags": [
   "Asian",
   "Black",
   "Fade",
   "Round Face Shape",
   "Skin Fade",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: a skin-fade textured crop in black straight hair — the top clearly longer with a forward-worn textured fringe and visible piecey texture, a tight skin fade on the sides and back and the ears fully visible; the top is not buzz-short and not flat. Tags: Asian, Black, Fade, Round Face Shape, Skin Fade, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1081",
  "title": "贴皮渐变纹理发型",
  "category": "Fade 渐变",
  "tags": [
   "Fade",
   "Oval Face Shape",
   "Skin Fade",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: hair, with a skin fade, with light texture. Tags: Fade, Oval Face Shape, Skin Fade, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1082",
  "title": "短直贴皮渐变纹理细软发型",
  "category": "短发",
  "tags": [
   "Diamond Face Shape",
   "Fine",
   "Normal",
   "Short",
   "Skin Fade",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: short straight hair, with a skin fade, fine and soft, with light texture. Tags: Diamond Face Shape, Fine, Normal, Short, Skin Fade, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1083",
  "title": "棕发短法式碎盖渐变纹理发型",
  "category": "短发",
  "tags": [
   "Brown",
   "French Crop",
   "Fringe",
   "Oval Face Shape",
   "Short",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: a French crop in deep golden grey-brown hair — a longer choppy textured fringe swept to one side across the forehead, a short textured top and short faded sides; the colour is a dark golden ash-brown, not platinum blonde, and the fringe is choppy and side-swept, not a short blunt straight fringe. Tags: Brown, French Crop, Fringe, Oval Face Shape, Short, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1085",
  "title": "短刘海渐变发型",
  "category": "短发",
  "tags": [
   "Fade",
   "Fringe",
   "Oval Face Shape",
   "Short"
  ],
  "prompt": "Men's hairstyle reference: an extremely short fade in black hair — the top nearly buzz-cut short and flat, finished with a short square straight-across fringe at the front hairline, and a tight fade on the sides; the top has almost no length and no spiky texture. Tags: Fade, Fringe, Oval Face Shape, Short. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1086",
  "title": "棕发中长后梳复古发型",
  "category": "中长发",
  "tags": [
   "90s Throwback",
   "Brown",
   "Classic",
   "Medium",
   "Rectangle Face Shape",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: medium-length brown hair, brushed back off the face, thick and dense, a 90s throwback style, a classic style. Tags: 90s Throwback, Brown, Classic, Medium, Rectangle Face Shape, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1087",
  "title": "中长微卷刘海狼尾纹理发型",
  "category": "中长发",
  "tags": [
   "Fine",
   "Fringe",
   "Medium",
   "Mullet",
   "Round Face Shape",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length wavy hair, with a fringe falling over the forehead, with a mullet tail at the back, with light texture, fine and soft. Tags: Fine, Fringe, Medium, Mullet, Round Face Shape, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1088",
  "title": "棕发长卷半丸子头纹理发型",
  "category": "长发",
  "tags": [
   "Brown",
   "Curly",
   "Long",
   "Oval Face Shape",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: long curly brown hair with a half-up bun — the top section of hair gathered and tied into a small bun on top of the head, the rest of the long wavy-curly hair falling loose past the shoulders on both sides; the half-bun is the defining feature and the hair is not all worn loose. Tags: Brown, Curly, Long, Oval Face Shape, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1089",
  "title": "灰发短直平头侧分经典发型",
  "category": "短发",
  "tags": [
   "Beard",
   "Classic",
   "Grey",
   "Round Face Shape",
   "Scissor Cut",
   "Short",
   "Side Part",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: short straight grey hair, with a side part, in a short crew cut, with a scissor-cut finish, a classic style, worn with a beard. Tags: Beard, Classic, Grey, Round Face Shape, Scissor Cut, Short, Side Part, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1090",
  "title": "中长飞机头后梳经典发型",
  "category": "中长发",
  "tags": [
   "Asian",
   "Classic",
   "Medium",
   "Quiff",
   "Round Face Shape",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: medium-length hair, brushed up into a quiff, brushed back off the face, thick and dense, a classic style. Tags: Asian, Classic, Medium, Quiff, Round Face Shape, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1091",
  "title": "短直大背头经典浓密发型",
  "category": "短发",
  "tags": [
   "Asian Hair",
   "Classic",
   "Diamond Face Shape",
   "Short",
   "Slicked Back",
   "Straight",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: short straight hair, slicked straight back, thick and dense, a classic style. Tags: Asian Hair, Classic, Diamond Face Shape, Short, Slicked Back, Straight, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1092",
  "title": "黑发短非洲卷贴皮渐变经典发型",
  "category": "短发",
  "tags": [
   "Afro",
   "Black",
   "Classic",
   "Oval Face Shape",
   "Short",
   "Skin Fade"
  ],
  "prompt": "Men's hairstyle reference: short black hair, in a full afro shape, with a skin fade, a classic style. Tags: Afro, Black, Classic, Oval Face Shape, Short, Skin Fade. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1094",
  "title": "中长直狼尾剪裁发型",
  "category": "中长发",
  "tags": [
   "Asian Hair",
   "Medium",
   "Mullet",
   "Oval Face Shape",
   "Scissor Cut",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight hair, with a mullet tail at the back, with a scissor-cut finish. Tags: Asian Hair, Medium, Mullet, Oval Face Shape, Scissor Cut, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1266",
  "title": "灰发短卷寸头",
  "category": "短发",
  "tags": [
   "Buzz Cut",
   "Curly",
   "Grey",
   "Round Face Shape",
   "Short"
  ],
  "prompt": "Men's hairstyle reference: short curly grey hair, cut very short all over. Tags: Buzz Cut, Curly, Grey, Round Face Shape, Short. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1097",
  "title": "灰发微卷飞机头经典发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Classic",
   "Grey",
   "Quiff",
   "Round Face Shape",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: wavy grey hair, brushed up into a quiff, a classic style. Tags: Classic, Grey, Quiff, Round Face Shape, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1099",
  "title": "灰发短飞机头侧分渐变收尾发型",
  "category": "短发",
  "tags": [
   "Diamond Face Shape",
   "Grey",
   "Quiff",
   "Scissor Cut",
   "Short",
   "Side Part",
   "taper"
  ],
  "prompt": "Men's hairstyle reference: a short quiff with a side part in near-white silver-grey hair — the hair almost white silver and very light overall, brushed up into a short quiff from a clean side part, with scissor-cut tapered short sides; not dark salt-and-pepper grey. Tags: Diamond Face Shape, Grey, Quiff, Scissor Cut, Short, Side Part, taper. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1100",
  "title": "棕发直渐变纹理浓密发型",
  "category": "Fade 渐变",
  "tags": [
   "Brown",
   "Fade",
   "Normal",
   "Oval Face Shape",
   "Straight",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: straight brown hair, with a fade, thick and dense, with light texture. Tags: Brown, Fade, Normal, Oval Face Shape, Straight, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1101",
  "title": "棕发短直平头经典发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Classic",
   "Receding",
   "Short",
   "Straight",
   "Triangle Face Shape"
  ],
  "prompt": "Men's hairstyle reference: short straight brown hair, in a short crew cut, a classic style, with a receding hairline. Tags: Brown, Classic, Receding, Short, Straight, Triangle Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1103",
  "title": "棕发短直侧分浓密发型",
  "category": "短发",
  "tags": [
   "Rectangle Face Shape",
   "Brown",
   "Classic",
   "Short",
   "Side Part",
   "Straight",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: thick, dense, full medium-length straight brown hair in a classic side part — a complete full hairline with only a small natural widow's peak at the centre, the hair thick and full everywhere with no thinning, no receding hairline and no visible scalp. Tags: Rectangle Face Shape, Brown, Classic, Short, Side Part, Straight, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1104",
  "title": "卷刘海纹理发型",
  "category": "Fringe 刘海",
  "tags": [
   "Curly",
   "Fringe",
   "Oval Face Shape",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: curly hair, with a fringe falling over the forehead, with light texture. Tags: Curly, Fringe, Oval Face Shape, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1105",
  "title": "中长侧分后梳纹理发型",
  "category": "中长发",
  "tags": [
   "Classic",
   "Medium",
   "Oval Face Shape",
   "Scissor Cut",
   "Side Part"
  ],
  "prompt": "Men's hairstyle reference: medium-length hair, brushed back off the face, with a side part, with a scissor-cut finish, with light texture, a classic style. Tags: Classic, Medium, Oval Face Shape, Scissor Cut, Side Part. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1106",
  "title": "中长高耸尖刺蓬巴杜纹理发型",
  "category": "中长发",
  "tags": [
   "Diamond Face Shape",
   "Medium",
   "Normal",
   "Pompadour",
   "Texture",
   "Thick",
   "Volume"
  ],
  "prompt": "Men's hairstyle reference: a tall spiky pompadour — a medium-length thick top swept dramatically up and back into a high, voluminous pompadour with defined spiky texture and great height, with shorter neat sides; not a low, flat slicked-back style. Tags: Diamond Face Shape, Medium, Normal, Pompadour, Texture, Thick, Volume. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1108",
  "title": "飞机头纹理发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Oval Face Shape",
   "Quiff"
  ],
  "prompt": "Men's hairstyle reference: a short textured quiff in dark brown hair, the top swept up with clear height and short neat sides. Tags: Oval Face Shape, Quiff. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1114",
  "title": "棕发短尖刺刘海纹理经典发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Classic",
   "Rectangle Face Shape",
   "Texture",
   "Fringe",
   "Short"
  ],
  "prompt": "Men's hairstyle reference: a short spiky textured crop in brown hair — short spikes with piecey texture across the top including a short spiky fringe, and a short fade on the sides with the ears fully visible; not a smooth bowl fringe, and the sides do not cover the ears. Tags: Brown, Classic, Rectangle Face Shape, Texture, Fringe, Short. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1115",
  "title": "黑发非洲卷纹理发型",
  "category": "Afro 非洲卷",
  "tags": [
   "Afro",
   "Black",
   "Round Face Shape",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: a compact medium round afro in black hair — tight natural curls in a neat rounded shape of moderate, compact volume held close to the head; not a huge, oversized afro. Tags: Afro, Black, Round Face Shape, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1116",
  "title": "棕发短卷纹理经典发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Classic",
   "Oval Face Shape",
   "Short",
   "Texture",
   "Wavy",
   "Curly",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: a short classic cut in thick brown hair — the top with obvious tight curls and waves and real volume and texture, a classic short back and sides with the ears visible; the top is clearly curly and wavy, not flat and not straight. Tags: Brown, Classic, Oval Face Shape, Short, Texture, Wavy, Curly, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1118",
  "title": "中长飞机头渐变收尾经典发型",
  "category": "中长发",
  "tags": [
   "Classic",
   "Medium",
   "Quiff",
   "Round Face Shape",
   "taper"
  ],
  "prompt": "Men's hairstyle reference: medium-length hair, brushed up into a quiff, with a tapered finish, a classic style. Tags: Classic, Medium, Quiff, Round Face Shape, taper. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1119",
  "title": "金发长微卷刘海纹理细软发型",
  "category": "长发",
  "tags": [
   "Blonde",
   "Fine",
   "Fringe",
   "Long",
   "Oval Face Shape",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: long wavy blond hair, with a fringe falling over the forehead, fine and soft, with light texture. Tags: Blonde, Fine, Fringe, Long, Oval Face Shape, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1122",
  "title": "红发长微卷纹理细软发型",
  "category": "长发",
  "tags": [
   "Fine",
   "Long",
   "Oval Face Shape",
   "Red",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: long wavy red hair, fine and soft, with light texture. Tags: Fine, Long, Oval Face Shape, Red, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1124",
  "title": "微卷纹理浓密发型",
  "category": "其他发型",
  "tags": [
   "Oval Face Shape",
   "Texture",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: a short textured cut in thick brown, slightly wavy hair — length only on top with piecey texture, short sides with the ears fully visible and nothing reaching the collar; not medium-length wavy hair covering the ears. Tags: Oval Face Shape, Texture, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1126",
  "title": "棕发中长卷狼尾",
  "category": "中长发",
  "tags": [
   "Brown",
   "Curly",
   "Medium",
   "Mullet",
   "Triangle Face Shape",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: a curly mini-mullet in brown hair — a curly textured top and fringe, shorter sides and only a short length at the back, the back staying short and well above the shoulders; not a long wolf-tail mullet whose curled back reaches the shoulders. Tags: Brown, Curly, Medium, Mullet, Triangle Face Shape, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1127",
  "title": "棕发中长卷纹理浓密发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Curly",
   "Medium",
   "Square Face Shape",
   "Thick",
   "Triangle Face Shape"
  ],
  "prompt": "Men's hairstyle reference: medium-length brown hair in loose wavy curls — big loose open waves with a soft flowing texture and thick full body, falling to around the ears and jaw; the waves are loose and open, not tight small ringlets. Tags: Brown, Curly, Medium, Square Face Shape, Thick, Triangle Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1129",
  "title": "棕发长波浪发型",
  "category": "长发",
  "tags": [
   "Wavy",
   "Long",
   "Triangle Face Shape",
   "Brown"
  ],
  "prompt": "Men's hairstyle reference: long brown hair in loose, flowing waves — long loose wavy hair falling past the shoulders with soft large open waves and a natural relaxed texture; the waves are loose and open, not tight curls. Tags: Wavy, Long, Triangle Face Shape, Brown. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1130",
  "title": "棕发中长卷经典剪裁发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Classic",
   "Curly",
   "Medium",
   "Scissor Cut",
   "Triangle Face Shape"
  ],
  "prompt": "Men's hairstyle reference: a medium-length curly classic scissor cut in brown hair — natural curls with clear medium length on the top and sides, the curls reaching down to cover the tops of the ears in a classic scissor-cut shape; the hair is medium length, not a short crop cut above the ears. Tags: Brown, Classic, Curly, Medium, Scissor Cut, Triangle Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1132",
  "title": "棕发卷刘海后梳纹理发型",
  "category": "Fringe 刘海",
  "tags": [
   "Brown",
   "Curly",
   "Fringe",
   "Texture",
   "Triangle Face Shape",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: curly brown hair, brushed back off the face, with a fringe falling over the forehead, with light texture. Tags: Brown, Curly, Fringe, Texture, Triangle Face Shape, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1133",
  "title": "短寸头纹理经典发型",
  "category": "短发",
  "tags": [
   "Buzz Cut",
   "Classic",
   "Short",
   "Texture",
   "Triangle Face Shape"
  ],
  "prompt": "Men's hairstyle reference: short hair, cut very short all over, with light texture, a classic style. Tags: Buzz Cut, Classic, Short, Texture, Triangle Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1134",
  "title": "棕发短卷纹理发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Curly",
   "Short",
   "Texture",
   "Triangle Face Shape"
  ],
  "prompt": "Men's hairstyle reference: short brown hair with loose large waves swept to the side — soft open waves with a clear side-swept direction and visible texture; the waves are loose and large, not tight small uniform curls. Tags: Brown, Curly, Short, Texture, Triangle Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1135",
  "title": "金发非洲卷双发髻纹理发型",
  "category": "Afro 非洲卷",
  "tags": [
   "Afro",
   "Blonde",
   "Coarse",
   "Curly",
   "Oval Face Shape",
   "Texture",
   "Dyed"
  ],
  "prompt": "Men's hairstyle reference: an afro hairstyle with two puffs — coarse curly afro-textured hair gathered into two rounded bunches on top with blonde golden tips, and short closely-cut sides; the two blonde-tipped puffs are the defining feature, not a single plain all-black round afro. Tags: Afro, Blonde, Coarse, Curly, Oval Face Shape, Texture, Dyed. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1136",
  "title": "浅灰金中长后梳纹理发型",
  "category": "中长发",
  "tags": [
   "90s Throwback",
   "Classic",
   "Medium",
   "Oval Face Shape",
   "Scissor Cut",
   "Texture",
   "Grey"
  ],
  "prompt": "Men's hairstyle reference: medium-length hair in a light grey-blonde ash tone, slicked straight back — the hair combed smoothly back with lightly textured ends and no parting at all; the colour is light ash grey-blonde, not black, and there is no centre part. Tags: 90s Throwback, Classic, Medium, Oval Face Shape, Scissor Cut, Texture, Grey. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1137",
  "title": "棕发短凌乱纹理浓密发型",
  "category": "短发",
  "tags": [
   "Round Face Shape",
   "Texture",
   "Thick",
   "Brown",
   "Short"
  ],
  "prompt": "Men's hairstyle reference: a short brown textured crop — short thick brown hair in a neat textured crop with a short tidy fringe line and short tidy sides; the hair is short and brown, not longer black messy hair with the fringe falling over the forehead. Tags: Round Face Shape, Texture, Thick, Brown, Short. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1138",
  "title": "短凯撒头渐变收尾凌乱发型",
  "category": "短发",
  "tags": [
   "Classic",
   "Fringe",
   "Oval Face Shape",
   "Scissor Cut",
   "Short",
   "taper",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: short hair, in a Caesar cut with a short straight fringe, with a tapered finish, with a scissor-cut finish, tousled, with light texture, a classic style. Tags: Classic, Fringe, Oval Face Shape, Scissor Cut, Short, taper, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1139",
  "title": "棕发微卷凯撒头剪裁柔顺发型",
  "category": "Fringe 刘海",
  "tags": [
   "Brown",
   "Fringe",
   "Oval Face Shape",
   "Scissor Cut",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: wavy brown hair, in a Caesar cut with a short straight fringe, with a scissor-cut finish, smooth and sleek. Tags: Brown, Fringe, Oval Face Shape, Scissor Cut, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1140",
  "title": "棕发微卷凌乱纹理发型",
  "category": "其他发型",
  "tags": [
   "Brown",
   "Dyed",
   "Oval Face Shape",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: wavy dyed brown hair, tousled, with light texture. Tags: Brown, Dyed, Oval Face Shape, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1142",
  "title": "棕发中长卷低渐变经典剪裁发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Classic",
   "Curly",
   "Fade",
   "Medium",
   "Oval Face Shape",
   "Scissor Cut"
  ],
  "prompt": "Men's hairstyle reference: tight curls in brown to dark-blond hair with a low fade — a medium-length top of tight natural curls and a clean low fade on the sides and back; the colour is brown / dark blond, not bright bleached blonde. Tags: Brown, Classic, Curly, Fade, Medium, Oval Face Shape, Scissor Cut. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1144",
  "title": "棕发中长侧分后梳渐变收尾发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Classic",
   "Fine",
   "Medium",
   "Oval Face Shape",
   "Side Part",
   "Straight",
   "taper"
  ],
  "prompt": "Men's hairstyle reference: a medium-length brown side-parted cut brushed back — straight fine brown hair with a clean side part, brushed back neatly, with short tapered sides ending above the ears and the ears fully visible; not centre-parted, and the sides do not fall long over the ears toward the collar. Tags: Brown, Classic, Fine, Medium, Oval Face Shape, Side Part, Straight, taper. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1145",
  "title": "棕发短大背头渐变收尾后梳发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Fine",
   "Round Face Shape",
   "Short",
   "Slicked Back",
   "taper",
   "Texture",
   "Thinning"
  ],
  "prompt": "Men's hairstyle reference: short brown hair, slicked straight back, brushed back off the face, with a tapered finish, fine and soft, with light texture, thinning. Tags: Brown, Fine, Round Face Shape, Short, Slicked Back, taper, Texture, Thinning. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1146",
  "title": "长微卷细软稀疏发型",
  "category": "长发",
  "tags": [
   "Fine",
   "Long",
   "Thinning",
   "Triangle Face Shape",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: long wavy hair, fine and soft, thinning. Tags: Fine, Long, Thinning, Triangle Face Shape, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1148",
  "title": "棕发微卷后梳经典细软发型",
  "category": "其他发型",
  "tags": [
   "Brown",
   "Classic",
   "Diamond Face Shape",
   "Fine",
   "Thinning",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: wavy brown hair, brushed back off the face, fine and soft, thinning, a classic style. Tags: Brown, Classic, Diamond Face Shape, Fine, Thinning, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1149",
  "title": "棕发中长微卷湿发感复古发型",
  "category": "中长发",
  "tags": [
   "90s Throwback",
   "Brown",
   "Medium",
   "Rectangle Face Shape",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length wavy brown hair, with a wet look, a 90s throwback style. Tags: 90s Throwback, Brown, Medium, Rectangle Face Shape, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1150",
  "title": "中长卷经典剪裁发型",
  "category": "中长发",
  "tags": [
   "Classic",
   "Curly",
   "Medium",
   "Scissor Cut",
   "Short",
   "Triangle Face Shape",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length curly hair, with a scissor-cut finish, a classic style. Tags: Classic, Curly, Medium, Scissor Cut, Short, Triangle Face Shape, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1152",
  "title": "中长卷飞机头大背头纹理发型",
  "category": "中长发",
  "tags": [
   "Curly",
   "Medium",
   "Oval Face Shape",
   "Quiff",
   "Scissor Cut",
   "Slicked Back",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length curly hair, brushed up into a quiff, slicked straight back, with a scissor-cut finish, with light texture. Tags: Curly, Medium, Oval Face Shape, Quiff, Scissor Cut, Slicked Back, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1153",
  "title": "黑发短直刺头纹理低渐变发型",
  "category": "Fade 渐变",
  "tags": [
   "Black",
   "Fade",
   "Square Face Shape",
   "Straight",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: a short black cut with a choppy spiky textured top swept upward and a low fade — the top cut into choppy spikes standing up with clear texture and the sides in a low fade; the top is spiky and lifted, not a flat straight blunt fringe lying across the forehead. Tags: Black, Fade, Square Face Shape, Straight, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1154",
  "title": "棕发短直刺头纹理发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Short",
   "Straight",
   "Texture",
   "Triangle Face Shape"
  ],
  "prompt": "Men's hairstyle reference: short straight brown hair, styled up in short spikes, with light texture. Tags: Brown, Short, Straight, Texture, Triangle Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1155",
  "title": "光头稀疏发型",
  "category": "光头 Shaved Head",
  "tags": [
   "Oval Face Shape",
   "Shaved Head",
   "Thinning"
  ],
  "prompt": "Men's hairstyle reference: a shaved head, very short buzzed hair all over, thinning. Tags: Oval Face Shape, Shaved Head, Thinning. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1156",
  "title": "短寸头渐变浓密发型",
  "category": "短发",
  "tags": [
   "Buzz Cut",
   "Fade",
   "Rectangle Face Shape",
   "Short",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: short hair, cut very short all over, with a fade, thick and dense. Tags: Buzz Cut, Fade, Rectangle Face Shape, Short, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1157",
  "title": "黑发非洲卷辫发",
  "category": "Afro 非洲卷",
  "tags": [
   "Afro",
   "Black",
   "Braids",
   "Oval Face Shape"
  ],
  "prompt": "Men's hairstyle reference: black hair, in a full afro shape, in braids. Tags: Afro, Black, Braids, Oval Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1159",
  "title": "黑发中长非洲卷玉米辫辫发渐变发型",
  "category": "中长发",
  "tags": [
   "Afro",
   "Black",
   "Braids",
   "Curly",
   "Fade",
   "Medium",
   "Oval Face Shape"
  ],
  "prompt": "Men's hairstyle reference: medium-length curly black hair, in a full afro shape, in tight cornrows, with a fade. Tags: Afro, Black, Braids, Curly, Fade, Medium, Oval Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1161",
  "title": "黑发短玉米辫中分贴皮发型",
  "category": "短发",
  "tags": [
   "Black",
   "Braids",
   "Centre Part",
   "Round Face Shape",
   "Short",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: short tight cornrows in black hair braided flat against the scalp — neat cornrows running front to back with a centre part, every braid short and lying tight and flat on the head; these are tight cornrows, not long thick braids hanging loose to the jaw. Tags: Black, Braids, Centre Part, Round Face Shape, Short, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1163",
  "title": "棕发中长卷狼尾",
  "category": "中长发",
  "tags": [
   "Brown",
   "Curly",
   "Medium",
   "Mullet",
   "Oval Face Shape",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: a curly mini-mullet in dark brown hair — a curly top and shorter curly sides with a clearly longer curly back falling toward the nape in a mullet shape; the colour is dark brown, not bright copper or ginger. Tags: Brown, Curly, Medium, Mullet, Oval Face Shape, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1165",
  "title": "金发卷刘海纹理发型",
  "category": "Fringe 刘海",
  "tags": [
   "Blonde",
   "Curly",
   "Dyed",
   "Fringe",
   "Square Face Shape"
  ],
  "prompt": "Men's hairstyle reference: curly dyed blond hair, with a fringe falling over the forehead, with light texture. Tags: Blonde, Curly, Dyed, Fringe, Square Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1167",
  "title": "棕发长卷狼尾层次年代复古发型",
  "category": "长发",
  "tags": [
   "Brown",
   "Curly",
   "Long",
   "Mullet",
   "Oval Face Shape",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: long curly brown hair, with a mullet tail at the back, with layered ends, a vintage style. Tags: Brown, Curly, Long, Mullet, Oval Face Shape, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1169",
  "title": "金发短卷纹理细软挑染发型",
  "category": "短发",
  "tags": [
   "Blonde",
   "Curly",
   "Dyed",
   "Fine",
   "Oval Face Shape",
   "Short",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: short curly dyed blond hair, with highlights, fine and soft, with light texture. Tags: Blonde, Curly, Dyed, Fine, Oval Face Shape, Short, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1170",
  "title": "长非洲卷脏辫辫发浓密发型",
  "category": "长发",
  "tags": [
   "Afro",
   "Curly",
   "Long",
   "Oval Face Shape",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: long curly hair, in a full afro shape, in long dreadlocks, thick and dense. Tags: Afro, Curly, Long, Oval Face Shape, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1172",
  "title": "微卷大背头渐变收尾湿发感发型",
  "category": "Taper 渐层",
  "tags": [
   "Slicked Back",
   "Square Face Shape",
   "taper",
   "Texture",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: wavy hair, slicked straight back, with a tapered finish, with a wet look, with light texture, thick and dense. Tags: Slicked Back, Square Face Shape, taper, Texture, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1173",
  "title": "红发短波浪纹贴皮发型",
  "category": "短发",
  "tags": [
   "Dyed",
   "Round Face Shape",
   "Texture",
   "Wavy",
   "Red",
   "Short"
  ],
  "prompt": "Men's hairstyle reference: a very short close-cropped 360-wave cut in bright orange-red — the hair cropped short and flat against the head with a visible rippled wave pattern all over; the cut is short and close, not a full voluminous curly afro. Tags: Dyed, Round Face Shape, Texture, Wavy, Red, Short. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1175",
  "title": "金发中长直狼尾侧铲细软发型",
  "category": "中长发",
  "tags": [
   "Blonde",
   "Dyed",
   "Fine",
   "Medium",
   "Mullet",
   "Square Face Shape",
   "Straight",
   "Thinning",
   "Undercut"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight dyed blond hair, with a mullet tail at the back, with shaved sides, fine and soft, thinning. Tags: Blonde, Dyed, Fine, Medium, Mullet, Square Face Shape, Straight, Thinning, Undercut. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1176",
  "title": "中长微卷发型",
  "category": "中长发",
  "tags": [
   "Medium",
   "Oval Face Shape",
   "Square Face Shape",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length wavy dark brown hair with a side part and loose natural waves, the ends reaching ear level. Tags: Medium, Oval Face Shape, Square Face Shape, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1182",
  "title": "卷狼尾浓密发型",
  "category": "Mullet 狼尾",
  "tags": [
   "Curly",
   "Mullet",
   "Rectangle Face Shape",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: curly hair, with a mullet tail at the back, thick and dense. Tags: Curly, Mullet, Rectangle Face Shape, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1184",
  "title": "棕发短刘海寸头碎盖",
  "category": "寸头 Buzz Cut",
  "tags": [
   "Brown",
   "Buzz Cut",
   "crop",
   "Fringe",
   "Round Face Shape"
  ],
  "prompt": "Men's hairstyle reference: brown hair, with a short fringe, cut very short all over, in a short textured crop. Tags: Brown, Buzz Cut, crop, Fringe, Round Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1186",
  "title": "红发短飞机头渐变收尾纹理发型",
  "category": "短发",
  "tags": [
   "Oval Face Shape",
   "Quiff",
   "Red",
   "Scissor Cut",
   "Short",
   "taper",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: a short quiff in ginger reddish-blond hair — the front brushed up into a short neat quiff with a textured finish and scissor-cut tapered sides; the colour is ginger / reddish blond, not dark brown. Tags: Oval Face Shape, Quiff, Red, Scissor Cut, Short, taper, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1187",
  "title": "卷大背头侧分纹理发型",
  "category": "Side Part 侧分",
  "tags": [
   "Curly",
   "Round Face Shape",
   "Side Part",
   "Slicked Back",
   "Texture",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: curly hair, slicked straight back, with a side part, with light texture, thick and dense. Tags: Curly, Round Face Shape, Side Part, Slicked Back, Texture, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1188",
  "title": "中长卷纹理发型",
  "category": "中长发",
  "tags": [
   "Asian Hair",
   "Curly",
   "Medium",
   "Round Face Shape",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length curly hair, with light texture. Tags: Asian Hair, Curly, Medium, Round Face Shape, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1190",
  "title": "黑发非洲卷平顶纹理浓密发型",
  "category": "Afro 非洲卷",
  "tags": [
   "Afro",
   "Black",
   "Flat Top",
   "Rectangle Face Shape",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: black hair, in a full afro shape, with a flat-top shape, thick and dense, with light texture. Tags: Afro, Black, Flat Top, Rectangle Face Shape, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1191",
  "title": "黑发非洲卷寸头纹理浓密发型",
  "category": "寸头 Buzz Cut",
  "tags": [
   "Afro",
   "Black",
   "Buzz Cut",
   "Rectangle Face Shape",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: black hair, in a full afro shape, cut very short all over, thick and dense, with light texture. Tags: Afro, Black, Buzz Cut, Rectangle Face Shape, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1192",
  "title": "直后梳复古浓密发型",
  "category": "其他发型",
  "tags": [
   "90s Throwback",
   "Square Face Shape",
   "Straight",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: straight hair, brushed back off the face, thick and dense, a 90s throwback style. Tags: 90s Throwback, Square Face Shape, Straight, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1193",
  "title": "黑发长非洲卷脏辫纹理浓密发型",
  "category": "长发",
  "tags": [
   "Afro",
   "Black",
   "Curly",
   "Long",
   "Oval Face Shape",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: long curly black hair, in a full afro shape, in long dreadlocks, thick and dense, with light texture. Tags: Afro, Black, Curly, Long, Oval Face Shape, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1194",
  "title": "短非洲卷碎盖低渐变纹理发型",
  "category": "短发",
  "tags": [
   "Afro",
   "crop",
   "Fade",
   "Oval Face Shape",
   "Short",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: short hair, in a full afro shape, in a short textured crop, with a low fade, with light texture, thick and dense. Tags: Afro, crop, Fade, Oval Face Shape, Short, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1196",
  "title": "染发直帘式刘海中分复古发型",
  "category": "Fringe 刘海",
  "tags": [
   "90s Throwback",
   "Centre Part",
   "Dyed",
   "Fine",
   "Fringe",
   "Oval Face Shape",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: straight dyed hair, with a curtain fringe parted in the middle, with a centre part, fine and soft, a 90s throwback style. Tags: 90s Throwback, Centre Part, Dyed, Fine, Fringe, Oval Face Shape, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1198",
  "title": "黑发短直刘海纹理浓密发型",
  "category": "短发",
  "tags": [
   "Black",
   "Fringe",
   "Oval Face Shape",
   "Short",
   "Straight",
   "Texture",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: short straight black hair, with a fringe falling over the forehead, thick and dense, with light texture. Tags: Black, Fringe, Oval Face Shape, Short, Straight, Texture, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1199",
  "title": "黑发刺头凌乱纹理复古发型",
  "category": "其他发型",
  "tags": [
   "90s Throwback",
   "Black",
   "Round Face Shape",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: black messy spiky textured hair in a 90s emo style — choppy black spikes with a rough messy texture and piecey uneven points falling over the forehead and sides; the hair is black, not silver-grey. Tags: 90s Throwback, Black, Round Face Shape, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1201",
  "title": "黑发中长直大背头中分细软发型",
  "category": "中长发",
  "tags": [
   "Black",
   "Centre Part",
   "Dyed",
   "Fine",
   "Medium",
   "Round Face Shape",
   "Slicked Back",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: medium-length straight dyed black hair, slicked straight back, with a centre part, fine and soft. Tags: Black, Centre Part, Dyed, Fine, Medium, Round Face Shape, Slicked Back, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1202",
  "title": "金发直飞机头漂染发型",
  "category": "Quiff 飞机头",
  "tags": [
   "Blonde",
   "Dyed",
   "Normal",
   "Quiff",
   "Rectangle Face Shape",
   "Straight"
  ],
  "prompt": "Men's hairstyle reference: straight dyed blond hair, brushed up into a quiff. Tags: Blonde, Dyed, Normal, Quiff, Rectangle Face Shape, Straight. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1203",
  "title": "棕发中长飞机头纹理经典发型",
  "category": "中长发",
  "tags": [
   "Brown",
   "Classic",
   "Medium",
   "Quiff",
   "Square Face Shape",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: medium-length brown hair, brushed up into a quiff, with light texture, a classic style. Tags: Brown, Classic, Medium, Quiff, Square Face Shape, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1205",
  "title": "棕发短碎盖渐变经典发型",
  "category": "短发",
  "tags": [
   "Brown",
   "Classic",
   "crop",
   "Fade",
   "Fringe",
   "Short",
   "Square Face Shape"
  ],
  "prompt": "Men's hairstyle reference: short brown hair, in a short textured crop, with a fringe falling over the forehead, with a fade, a classic style. Tags: Brown, Classic, crop, Fade, Fringe, Short, Square Face Shape. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1206",
  "title": "金发中长微卷狼尾侧分剪裁发型",
  "category": "中长发",
  "tags": [
   "Blonde",
   "Medium",
   "Mullet",
   "Scissor Cut",
   "Side Part",
   "Square Face Shape",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length wavy blond hair, with a side part, with a mullet tail at the back, with a scissor-cut finish. Tags: Blonde, Medium, Mullet, Scissor Cut, Side Part, Square Face Shape, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1207",
  "title": "短寸头",
  "category": "短发",
  "tags": [
   "Buzz Cut",
   "Diamond Face Shape",
   "Short"
  ],
  "prompt": "Men's hairstyle reference: short hair, cut very short all over. Tags: Buzz Cut, Diamond Face Shape, Short. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1208",
  "title": "中长浓密发型",
  "category": "中长发",
  "tags": [
   "Diamond Face Shape",
   "Medium",
   "Thick"
  ],
  "prompt": "Men's hairstyle reference: medium-length thick dark brown hair with a side part, smooth with a light wave and the ends reaching ear level. Tags: Diamond Face Shape, Medium, Thick. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1267",
  "title": "中长微卷大背头凌乱浓密发型",
  "category": "中长发",
  "tags": [
   "Medium",
   "Oval Face Shape",
   "Slicked Back",
   "Thick",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length wavy hair, slicked straight back, tousled, thick and dense. Tags: Medium, Oval Face Shape, Slicked Back, Thick, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1213",
  "title": "黑发中长微卷凌乱纹理发型",
  "category": "中长发",
  "tags": [
   "Black",
   "Medium",
   "Square Face Shape",
   "Texture",
   "Wavy"
  ],
  "prompt": "Men's hairstyle reference: medium-length black hair in loose messy waves — a tousled layered cut with loose wavy movement and dishevelled texture, falling around the ears and forehead; the colour is black, not brown. Tags: Black, Medium, Square Face Shape, Texture, Wavy. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1216",
  "title": "蓝发短渐变发型",
  "category": "短发",
  "tags": [
   "Coloured Hair",
   "Dyed",
   "Fade",
   "Oval Face Shape",
   "Short"
  ],
  "prompt": "Men's hairstyle reference: short dyed blue hair, with a fade. Tags: Coloured Hair, Dyed, Fade, Oval Face Shape, Short. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 },
 {
  "m": "m1217",
  "title": "棕发短直碎盖纹理发型",
  "category": "短发",
  "tags": [
   "Brown",
   "crop",
   "Oval Face Shape",
   "Short",
   "Straight",
   "Texture"
  ],
  "prompt": "Men's hairstyle reference: short straight brown hair, in a short textured crop, with light texture. Tags: Brown, crop, Oval Face Shape, Short, Straight, Texture. Front-facing portrait on a pure white background; hairstyle structure, length and layers clearly visible, for men's hairstyle design reference."
 }
];
