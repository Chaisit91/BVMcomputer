"""Conservative review of shared manufacturer/part-number groups.

Equal specifications are candidates for aliasing, not proof of product identity.
No records are deleted and no contradictory values are overwritten.
"""
from collections import Counter

IGNORED={'part_id','source_record','source_commit','source_category','pipeline_version',
         'enrichment_evidence','manufacturer_verified_fields','inherited_fields','compatibility_evidence',
         'name','manufacturer','manufacturer_url','quality_status','quality_issue_codes'}

def specifications(row):
    return {k:v for k,v in row.items() if k not in IGNORED and not
            k.startswith(('metadata__','identifiers__','general_product_information__'))}

def review(groups,index):
    decisions=[]
    for group in groups:
        rows=[index[pid] for pid in group['part_ids']]
        specs=[specifications(r) for r in rows]
        keys=sorted(set().union(*(s.keys() for s in specs)))
        differences=[k for k in keys if any(s.get(k)!=specs[0].get(k) for s in specs[1:])]
        # A difference with two known values separates variants/spec conflicts;
        # missing values alone are a different review task.
        conflicts=[]
        for k in differences:
            known=[s.get(k) for s in specs if s.get(k) not in (None,[],{},'')]
            # Compare values, not repr: object key order and 1 vs 1.0 do
            # not create a spec contradiction when another row is missing.
            if known and any(value!=known[0] for value in known[1:]):conflicts.append(k)
        status=('different_specs_keep_separate' if conflicts else
                'incomplete_specs_review' if differences else 'equivalent_specs_review_identity')
        decisions.append({**group,'status':status,'different_fields':differences,
                          'conflicting_fields':conflicts,'action':'keep_all_records',
                          'records':[{'part_id':r['part_id'],'name':r['name'],
                                      'category':r['category']} for r in rows]})
    return decisions,dict(sorted(Counter(x['status'] for x in decisions).items()))
