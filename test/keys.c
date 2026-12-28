// Stands in for Windows' user32.dll, to test how Wren asks for Alt+Tab.   gcc -shared -fPIC keys.c -o keys.so
#include <stdint.h>
typedef intptr_t (*P)(intptr_t,uint32_t,uintptr_t,intptr_t);
typedef struct { uint32_t style; P proc; int32_t a,b; intptr_t inst,icon,cur,br; uint16_t *menu,*name; } W;
static P proc; static int held, refuse;
intptr_t DefWindowProcW(intptr_t h,uint32_t m,uintptr_t w,intptr_t l){return 77;}
uint16_t RegisterClassW(W*c){proc=c->proc;return c->name[0]=='W'&&c->name[7]=='s'&&c->name[8]==0;}
intptr_t CreateWindowExW(uint32_t e,uint16_t*c,uint16_t*n,uint32_t s,int x,int y,int w,int h,intptr_t p,intptr_t m,intptr_t i,intptr_t q){return p==-3&&proc(5,1,0,0)==77?5:0;}
int RegisterHotKey(intptr_t h,int id,uint32_t mod,uint32_t vk){if(refuse||h!=5||vk!=9||mod!=(id==1?1:5))return 0;held|=id;return 1;}
int UnregisterHotKey(intptr_t h,int id){held&=~id;return 1;}
int Held(void){return held;} void Refuse(int r){refuse=r;} intptr_t Press(int id){return held&id?proc(5,0x312,id,0):-1;}
