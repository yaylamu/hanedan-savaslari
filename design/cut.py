import sys, numpy as np, cv2
from PIL import Image
def cutout(path, soft=False):
    im = np.array(Image.open(path).convert('RGB')).astype(np.int16)
    h,w,_ = im.shape
    mx = im.max(2); mn = im.min(2)
    bgish = (((mn > 225) & (mx-mn < 22)) | (soft & (mn > 105) & (mx-mn < 20))).astype(np.uint8)  # white / light grey
    # flood from borders
    mask = np.zeros((h+2,w+2),np.uint8)
    reach = bgish.copy()
    ff = np.zeros((h,w),np.uint8)
    num, lab = cv2.connectedComponents(bgish, connectivity=4)
    border = set(np.unique(np.concatenate([lab[0],lab[-1],lab[:,0],lab[:,-1]])))
    border.discard(0)
    bg = np.isin(lab, list(border))
    alpha = np.where(bg, 0, 255).astype(np.uint8)
    # soft edge: erode slightly and blur
    alpha = cv2.erode(alpha, np.ones((3,3),np.uint8), 1)
    alpha = cv2.GaussianBlur(alpha, (3,3), 0)
    rgba = np.dstack([im.clip(0,255).astype(np.uint8), alpha])
    return rgba
def trim(rgba, pad=2):
    a = rgba[:,:,3]; ys,xs = np.where(a>20)
    return rgba[max(0,ys.min()-pad):ys.max()+pad+1, max(0,xs.min()-pad):xs.max()+pad+1]
def components(rgba, n):
    a = (rgba[:,:,3]>20).astype(np.uint8)
    d = cv2.dilate(a, np.ones((25,25),np.uint8))
    num, lab, stats, cent = cv2.connectedComponentsWithStats(d)
    comps = sorted(range(1,num), key=lambda i:-stats[i,cv2.CC_STAT_AREA])[:n]
    boxes = [stats[i] for i in comps]
    cents = [cent[i] for i in comps]
    # sort into rows
    order = sorted(range(len(comps)), key=lambda k:(cents[k][1], cents[k][0]))
    rows=[]; 
    for k in order:
        if rows and abs(cents[k][1]-cents[rows[-1][0]][1]) < rgba.shape[0]/(2*max(1,round(n**0.5))): rows[-1].append(k)
        else: rows.append([k])
    out=[]
    for r in rows:
        for k in sorted(r, key=lambda k:cents[k][0]):
            x,y,w,h,_ = boxes[k]
            sub = rgba[y:y+h, x:x+w].copy()
            m = (lab[y:y+h, x:x+w]==comps[k])
            sub[:,:,3] = np.where(m, sub[:,:,3], 0)
            out.append(trim(sub))
    return out
