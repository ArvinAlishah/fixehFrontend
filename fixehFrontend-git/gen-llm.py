# Regenerates public/llm.txt from backend source. Usage: python3 gen-llm.py <path-to-PadelClub/PadelClub>
import re,sys,glob
B=sys.argv[1]
src={f:open(f,encoding='utf-8-sig').read().replace('\r','') for f in glob.glob(B+'/Dtos/**/*.cs',recursive=True)+glob.glob(B+'/Enums/*.cs')}
allsrc='\n'.join(src.values())
defs={}
for m in re.finditer(r'record (\w+)\((.*?)\);',allsrc,re.S): defs[m[1]]=' '.join(m[2].split())
for m in re.finditer(r'class (\w+Query)\b\s*\{(.*?)\n\}',allsrc,re.S):
    defs[m[1]]=', '.join(f'{t} {n}{d.rstrip(";")}' for t,n,d in re.findall(r'public ([\w?<>]+) (\w+) \{ get; set; \}( = [^;]+;)?',m[2]))
enums={}
for m in re.finditer(r'enum (\w+)\s*\{(.*?)\}',allsrc,re.S):
    body=re.sub(r'//[^\n]*','',m[2]); n=0; out=[]
    for item in filter(None,(x.strip() for x in body.split(','))):
        k,_,v=item.partition('='); n=int(v) if v.strip() else n+1 if out else 0; out.append(f'{n}={k.strip()}')
    enums[m[1]]=', '.join(out)
roots='PagedResult ClubSearchQuery ClubListItemDto ClubDetailDto ClubStorefrontDto CourtDto CourtDetailDto SlotDto DayAvailabilityDto HomeDto OpenMatchCardDto TournamentSearchQuery TournamentCardDto TournamentDetailDto ProductSearchQuery ProductDto ListingSearchQuery ListingListItemDto ListingDetailDto ProvinceDto CityDto CoachCardDto CoachDetailDto PlayerCardDto'.split()
defs['PagedResult']='List<T> Items, int Total, int Page, int PageSize'
seen=[];queue=list(roots)
while queue:
    n=queue.pop(0)
    if n in seen or n not in defs: continue
    seen.append(n); queue+=re.findall(r'\b([A-Z]\w+)\b',defs[n])
used={e for n in seen for e in re.findall(r'\b([A-Z]\w+)\b',defs[n]) if e in enums}
def camel(s): return re.sub(r'(^|, )([\w?<>\[\]]+) (\w)',lambda m:f'{m[1]}{m[2]} {m[3].lower()}',s)
schemas='\n'.join(f'- {n} {{ {camel(defs[n])} }}' for n in seen)
enumtxt='\n'.join(f'- {e}: {enums[e]}' for e in sorted(used|{"CourtBookingStatus","MatchStatus"}&set(enums)))
guide=open('llm.guide.md',encoding='utf-8').read()
open('public/llm.txt','w',encoding='utf-8').write(guide.replace('@@SCHEMAS@@',schemas).replace('@@ENUMS@@',enumtxt))
