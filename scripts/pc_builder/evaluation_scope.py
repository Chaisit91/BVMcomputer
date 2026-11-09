"""Explain applicability without turning missing evidence into a passing check."""
from engine import evaluate
from rule_evidence import describe

CORE = {'cpu','motherboard','ram','case','psu','cpu_cooler'}


def assess_selection(parts, installed_bios=None, build_options=None, pair=False):
    result=evaluate(parts,installed_bios,build_options)
    categories={p['category'] for p in parts}
    complete=CORE <= categories and bool(categories & {'ssd','hdd'})
    applicable=[]; deferred=[]
    index={p['part_id']:p for p in parts}
    for original in result['checks']:
        check=describe(original,index)
        reason=None
        if check['status']=='unknown':
            if check['code']=='psu_power_budget' and (pair or not complete):
                reason='Requires a complete build including storage before assessing total power'
            elif check['code']=='display_path' and (pair or not complete):
                reason='Select a graphics card or verify integrated graphics on a complete build'
        if reason:
            deferred.append(dict(check,assessment_state='awaiting_selection',reason=reason))
        else:
            applicable.append(dict(check,assessment_state='missing_evidence' if check['status']=='unknown' else 'evaluated'))
    # Keep raw status/checks for compatibility with conservative existing clients.
    status='fail' if any(c['status']=='fail' for c in applicable) else 'unknown' if any(c['status']=='unknown' for c in applicable) else 'pass' if applicable else 'unknown'
    missing=sorted(CORE-categories)
    if not categories & {'ssd','hdd'}:missing.append('storage')
    return dict(result,assessment=dict(context='pair' if pair else 'build',complete=complete,
                status=status,applicable_checks=applicable,deferred_checks=deferred,
                missing_categories=missing,
                note='Non-applicable rules are not emitted; deferred checks are not passes. Complete is a category checklist, not certification.'))
