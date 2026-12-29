# 올리기 전에 한 번 돌려요: 파일 주소 뒤에 번호를 붙여 옛 파일이 남지 않게 하고, 미리 받을 목록도 새로 적어요
import io, re, json, pathlib, time
d = pathlib.Path(__file__).resolve().parent; p = d / 'index.html'; s = io.open(p, encoding='utf-8').read()
v = time.strftime('%m%d%H%M')
mods = [f.name for f in sorted(d.glob('*.js'))]
m = '<script type="importmap">' + json.dumps({'imports': {'./' + n: './' + n + '?v=' + v for n in mods}}, separators=(',', ':')) + '</script>'
s = re.sub(r'<script type="importmap">.*?</script>\n', '', s, flags=re.S)
s = re.sub(r'<link rel="modulepreload" href="\./[^"]*">\n', '', s)
pre = ''.join('<link rel="modulepreload" href="./%s?v=%s">\n' % (n, v) for n in mods if n not in ('main.js', 'world_lite.js'))
three = '<link rel="modulepreload" href="../shared/vendor/'
assert s.count(three) == 1
s = s.replace(three, m + '\n' + pre + three, 1)
s = re.sub(r'src="\./main\.js[^"]*"', 'src="./main.js?v=' + v + '"', s)
io.open(p, 'w', encoding='utf-8', newline='\n').write(s); print(v, mods)
