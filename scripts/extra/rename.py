"""python3 scripts/extra/rename.py [--go]   two people shouldn't have the same name. Changes a name in one simulation (and in content/facts.tsv), in one go per file"""
import re,sys,pathlib
R=pathlib.Path(__file__).resolve().parents[2]; GO='--go' in sys.argv
MAP=[('dev-isnt-joking','Denise','Irene'),('the-lump','Denise','Wendy'),('week-five','Denise','Wendy'),('quick-tip-screen','Wes','Milo'),('twelve-weeks','Wes','Milo'),('the-kid-you-were','Kevin','Seth'),('letting-someone-go','Teddy','Lukas'),('the-resumes','Teddy','Lukas'),
 ('the-reorg','Preston','Stuart'),('the-town-hall','Preston','Stuart'),('parent-teacher-night','Rick','Stan'),('parent-teacher-night','Owen','Adam'),('the-group-chat','Owen','Henry'),('mold','Pete','Ernie'),('the-hand','Priya','Anjali'),('three-grey-dots','Priya','Nadia'),
 ('friendly','Quinn','Jordan'),('we-should-talk','Quinn','Taylor'),('dont-fix-it','Walt','Roy'),('the-notification','Tyler','Ian'),('elevator-out','Gus','Manny'),('two-offers','Dolores','Joanne'),('homework-war','Linda','Brenda'),('the-complaint','Duchess','Pickles'),
 ('the-raise-pool','Denny','Norm'),('where-are-you-from','Gary','Murray'),('three-twelve','Patrice','Elaine'),('nico-2am','Bev','Nell'),('day-three','Bev','Nell')]
F=R/'content/facts.tsv'; T=F.read_text().split('\n')
for sim,a,b in MAP:
    p=R/f'content/scenes/{sim}.txt'; t=p.read_text(); L=t.split('\n'); n=0
    for i,l in enumerate(L):
        x=re.sub(rf"\b{a}\b",b,l)
        if x!=l: n+=1; L[i]=x; not GO and n<=3 and print('  ',sim,'|',x.strip()[:150])
    k=0
    for i,l in enumerate(T):
        c=l.split('\t')
        if len(c)>3 and sim in c: y=re.sub(rf"\b{a}\b",b,l); k+=y!=l; T[i]=y
    if GO: p.write_text('\n'.join(L))
    print(sim,a,'->',b,n,'lines,',k,'facts')
if GO: F.write_text('\n'.join(T))
