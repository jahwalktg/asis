import json
ID="$id.matches(/^[A-Za-z0-9_-]{22}$/)"
R="root.child"
def ok(up): return f"(newData{'.parent()'*up}.child('c').child($id).child('n').val() === now)"   # 같은 묶음에 관리 암호가 함께 왔는가
DAY="(now - now % 86400000) / 86400000"
GONE=f"(!{R}('m').child($id).exists() || {R}('m').child($id).child('end').val() + ({R}('m').child($id).child('days').val() + 1) * 86400000 < now)"
OPEN=f"({R}('m').child($id).child('open').val() === true && {R}('m').child($id).child('end').val() > now)"
r={"rules":{
 ".read":False,".write":False,
 "m":{"$id":{ # 양식 상태: 열림·마감 때·기간
   ".read":ID,
   ".write":f"{ID} && (newData.exists() ? (data.exists() ? {ok(2)} : (newData.parent().parent().child('a').child($id).exists() && !{R}('a').child($id).exists())) : ({ok(2)} || {GONE}))",
   ".validate":"newData.hasChildren(['open','end','days'])",
   "open":{".validate":"newData.isBoolean()"},
   "end":{".validate":"newData.isNumber() && (newData.val() === data.val() || (newData.val() > now && newData.val() < now + 8208000000))"},
   "days":{".validate":"(newData.val() === 3 || newData.val() === 7 || newData.val() === 14) && (!data.exists() || data.val() === newData.val())"},
   "due":{".validate":"newData.val() === true"},
   "$other":{".validate":False}}},
 "d":{"$id":{ # 잠근 양식
   ".read":f"{ID} && {OPEN}",
   ".write":f"newData.exists() ? (!data.exists() && !{R}('m').child($id).exists() && newData.parent().parent().child('m').child($id).exists()) : ({ok(2)} || {GONE})",
   ".validate":"newData.isString() && newData.val().length < 4000000"}},
 "a":{"$id":{ # 관리 암호: 아무도 못 읽음
   ".write":f"newData.exists() ? (!data.exists() && !{R}('m').child($id).exists() && newData.parent().parent().child('m').child($id).exists()) : ({ok(2)} || {GONE})",
   ".validate":"newData.isNumber() && newData.val() > 4503599627370495"}},
 "c":{"$id":{ # 관리 암호를 함께 낸 증거. 아무도 못 읽음
   ".write":f"newData.exists() ? newData.child('s').val() === {R}('a').child($id).val() : !newData.parent().parent().child('m').child($id).exists()",
   ".validate":"newData.hasChildren(['s','n'])",
   "s":{".validate":"newData.isNumber()"},"n":{".validate":"newData.val() === now"},"$other":{".validate":False}}},
 "n":{"$id":{ # 맡아 둔 수(200까지)
   ".read":ID,
   ".write":f"newData.exists() ? ({ok(2)} || ({OPEN} && newData.val() === (data.exists() ? data.val() : 0) + 1 && newData.val() <= 200)) : ({ok(2)} || {GONE})",
   ".validate":"newData.isNumber() && newData.val() >= 0 && newData.val() <= 200"}},
 "s":{"$id":{ # 잠근 제출물: 관리 암호를 물음에 담아야만 목록을 읽음
   ".indexOn":["t"],
   ".read":f"{R}('a').child($id).exists() && query.orderByChild === 't' && query.endAt === {R}('a').child($id).val()",
   ".write":f"!newData.exists() && ({ok(2)} || {GONE})",
   "$sid":{
    ".write":f"newData.exists() ? ($sid.matches(/^[A-Za-z0-9_-]{{32}}$/) && {OPEN} && (data.exists() || newData.parent().parent().parent().child('n').child($id).val() === ({R}('n').child($id).exists() ? {R}('n').child($id).val() : 0) + 1) && newData.parent().parent().parent().child('z').child('' + ({DAY} + {R}('m').child($id).child('days').val())).child($id).child($sid).val() === true) : ({ok(3)} || data.child('t').val() + {R}('m').child($id).child('days').val() * 86400000 < now)",
    ".validate":"newData.hasChildren(['t','d'])",
    "t":{".validate":"newData.val() === now"},"d":{".validate":"newData.isString() && newData.val().length < 300000"},"$other":{".validate":False}}}},
 "z":{ # 지울 날짜별 목록: 날짜가 지난 것만 읽을 수 있음
   ".read":f"query.orderByKey && query.endAt === '' + ({DAY} - 1)",
   "$d":{"$id":{"$k":{
    ".write":f"newData.exists() ? (!data.exists() && $d.matches(/^[0-9]{{5}}$/) && ($k === '_' ? newData.parent().parent().parent().parent().child('m').child($id).exists() && ({R}('m').child($id).exists() ? newData.parent().parent().parent().parent().child('c').child($id).child('n').val() === now : true) : newData.parent().parent().parent().parent().child('s').child($id).child($k).child('t').val() === now)) : $d < '' + ({DAY})",
    ".validate":"newData.val() === true"}}}}
}}
json.dump(r,open(__import__('os').path.join(__import__('os').path.dirname(__file__),'..','database.rules.json'),'w',encoding='utf-8'),indent=1,ensure_ascii=False)
