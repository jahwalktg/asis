# 올리기 전에 한 번: 화면 파일에 판 번호를 붙여 새로 고친 것이 바로 보이게 한다
import re,time,pathlib
v=str(int(time.time())); root=pathlib.Path(__file__).resolve().parent.parent
for p in ('index.html','f/index.html'):
    f=root/p; s=f.read_text(encoding='utf-8'); s=re.sub(r'((?:src|href)="(?!https?:)[^"?]+\.(?:js|css))(?:\?v=\d+)?"',rf'\1?v={v}"',s); f.write_text(s,encoding='utf-8',newline='\n')
print(v)
