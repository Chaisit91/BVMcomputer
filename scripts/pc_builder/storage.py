"""Three-valued M.2 slot assignment; an unknown slot cannot prove incompatibility."""
import re


def non_storage_slot(slot):
    """Explicit wireless A/E keys cannot host the SATA/NVMe SSDs we model.

    Missing keys remain eligible but unresolved by the separate key/layout rule.
    Preserve original indices: assignments also refer to raw slot positions.
    """
    key=re.sub(r'[^A-Z]', '',str(slot.get('key') or '').upper().replace('KEY',''))
    return key in ('A','E','AE','EA')


def edge(drive, slot):
    """True/False/None for known supported/unsupported/insufficient evidence."""
    if non_storage_slot(slot):return False
    size = re.search(r'M\.2[- ]?(\d{4,5})', str(drive.get('form_factor', '')), re.I)
    sizes = str(slot.get('size') or '')
    tokens = re.findall(r'\d{4,5}', sizes)
    size_ok = None
    if size and tokens:
        if size.group(1) in tokens:
            size_ok = True
        elif '-' not in sizes:  # A dash may denote an incompletely enumerated range.
            size_ok = False
    family = drive.get('interface_family')
    interface = str(slot.get('interface') or '').upper()
    known = ('PCIE' in interface or 'SATA' in interface)
    interface_ok = (family in interface) if known and family in ('PCIE', 'SATA') else None
    if False in (size_ok, interface_ok):
        return False
    return True if size_ok is True and interface_ok is True else None


def assignment(drives, slots, allow_unknown):
    """Augmenting paths avoid assigning the only SATA slot to a flexible NVMe drive."""
    owners = {}
    def visit(i, seen):
        for j, slot in enumerate(slots):
            compatible = edge(drives[i], slot)
            if j in seen or compatible is False or (compatible is None and not allow_unknown):
                continue
            seen.add(j)
            if j not in owners or visit(owners[j], seen):
                owners[j] = i
                return True
        return False
    if all(visit(i, set()) for i in range(len(drives))):
        return sorted([dict(part_id=drives[i]['part_id'], slot_index=j) for j, i in owners.items()], key=lambda x: x['part_id'])
    return None


def match_m2(drives, slots):
    if not isinstance(slots, list) or any(not isinstance(s, dict) for s in slots):
        return dict(status='unknown', assignment=None)
    exact = assignment(drives, slots, False)
    if exact is not None:
        return dict(status='pass', assignment=exact)
    possible = assignment(drives, slots, True)
    return dict(status='unknown' if possible is not None else 'fail', assignment=None)
