# Packs dist/index.html into one file with its fonts inside, so it needs no network and no claude.ai.
import sys,re,base64,urllib.request,urllib.parse
h=open('dist/index.html').read()
chars=''.join(sorted({c for c in h if c.isprintable()}))
UA={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130 Safari/537.36'}
get=lambda u:urllib.request.urlopen(urllib.request.Request(u,headers=UA)).read()
css=get('https://fonts.googleapis.com/css2?family=Londrina+Solid:wght@900&family=Grandstander:wght@900&family=Nunito:wght@600;800&display=swap&text='+urllib.parse.quote(chars)).decode()
css=re.sub(r'url\((https://[^)]+)\)',lambda m:'url(data:font/woff2;base64,'+base64.b64encode(get(m[1])).decode()+')',css)
h,n=re.subn(r'<link rel="stylesheet"[^>]+>',lambda m:'<style>\n'+css+'</style>',h);assert n==1
h,n=re.subn(r'<meta name="claude:search"[^>]+>','<meta name="description" content="A small paper-cutout adventure about light and memory. Plays on phone and computer.">\n<meta property="og:title" content="Lantern Keeper">\n<meta property="og:description" content="The island of Hush has forgotten itself. You have one light left.">\n<meta name="apple-mobile-web-app-capable" content="yes">',h);assert n==1
h,n=re.subn(r"const hot = window\.claude\?\.hot;.*?start\(hot\?\.data \?\? \{\}\);",'start({});',h,flags=re.S);assert n==1
assert 'claude' not in h.lower() and not re.findall(r'(?:src|href)="http|url\(http',h)
open('dist/lantern-keeper-3-languages.html','w').write(h);print(len(h))
