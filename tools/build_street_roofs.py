"""Fit two-pitch roofs to the EA survey using an existing offline source cache.

After tools/build_world.py, run with its 1 m EA tiles, OSTN15 and GIS dependencies:
    python tools/build_street_roofs.py --cache /tmp/oxford-ea-sp50nw

A roof covers its entire OSM polygon. Reject low extensions or cross-wings that
disagree with a single pair of slopes. Do not grow a simplified replacement hull.
"""
import argparse
from contextlib import ExitStack
import gzip
import json
import math
from pathlib import Path

import numpy as np
from pyproj import datadir
from pyproj.transformer import TransformerGroup
from pyproj.enums import TransformDirection
import rasterio
from rasterio.features import geometry_mask
from rasterio.mask import geometry_window
from shapely.geometry import LineString, Polygon, mapping
from shapely.ops import unary_union

import build_terrain as terrain
from build_heights import BASE, SURFACES
from build_world import EARTH_R, OUT, SRC, parse_len, survey_key

ROOT = Path(__file__).resolve().parents[1]
TARGET = ROOT / 'data/oxford-street-roofs.json'
DWELLINGS = {'house', 'terrace', 'semidetached_house', 'detached', 'residential'}
STREETS = {'St Clements Street', 'Cowley Road', 'The Plain', 'Iffley Road', 'Temple Street',
           'Stockmore Street', 'Caroline Street', 'Marston Street', 'Circus Street',
           'Dawson Street', 'Tyndale Road', 'York Place', 'Pensons Gardens', 'Alhambra Lane',
           'Boulter Street'}
# The council's St Clement's and Iffley Road appraisal identifies the paired
# two- and three-storey terraces. Endpoints are their OSM street-side corners.
COWLEY_ROWS = [
    (['w1328788559', 'w1328788560', 'w1328788561'], [97.1,44.8], [108.2,51.4]),
    (['w1328788556', 'w1328788557', 'w1328788558', 'w130878030'], [108.2,51.4], [122.8,59.9]),
]
# Two positions on the 16–26 block show 2020 ridge residuals, a recurring
# aerial feature in the 2014 orthophoto and the brick stacks in council fig. 52.
# Store them only for the exact reviewed footprint, subject to a successful fit.
STACKS={'w307739368:3dc4a3e5443aac1d':[[130.7,72.5,1.0],[139.6,78.1,1.1]]}


def terrain_foundation():
    asset = OUT.parent
    meta = json.loads((asset / 'oxford-terrain.json').read_text())
    grid = np.fromfile(asset / meta['file'], dtype='<i2').reshape(meta['height'], meta['width'])
    def sample(vertices):
        gx, gz = ((vertices[:, a]-meta[k])/meta['spacing'] for a, k in enumerate(['x0', 'z0']))
        gx, gz = np.clip(gx, 0, meta['width']-1), np.clip(gz, 0, meta['height']-1)
        c, r = np.minimum(gx.astype(int),meta['width']-2), np.minimum(gz.astype(int),meta['height']-2)
        fx, fz = gx-c, gz-r
        v = ((1-fx)*(1-fz)*grid[r,c]+fx*(1-fz)*grid[r,c+1]+(1-fx)*fz*grid[r+1,c]+fx*fz*grid[r+1,c+1])
        return np.sort(v)[len(v)//2]*.01+meta['datumODN']
    return sample


def collect(rasters, polygon, transform, coord, min_valid=16):
    # A conventional four-metre mid-terrace has only three sample columns
    # across its party walls; preserve them when they fall inside the outline.
    corners=list(polygon.minimum_rotated_rectangle.exterior.coords)
    narrow=min(math.dist(a,b) for a,b in zip(corners,corners[1:]))<5.3
    interior=polygon.buffer(-.43 if narrow else -.65)
    if interior.is_empty or interior.area<13:
        return None
    region=mapping(interior)
    window=geometry_window(rasters[0],[region])
    affine=rasters[0].window_transform(window)
    mask=geometry_mask([region],out_shape=(round(window.height),round(window.width)),transform=affine,invert=True)
    rows,cols=np.nonzero(mask)
    dtm,last,first=[r.read(1,window=window,masked=True).astype(float).filled(np.nan)[mask] for r in rasters]
    valid=np.isfinite(dtm)&np.isfinite(last)&np.isfinite(first)&(last-dtm>=2.4)&(last-dtm<25)&(abs(last-first)<.72)
    if np.count_nonzero(valid)<min_valid or np.mean(valid)<.76:
        return None
    east,north=affine*(cols[valid]+.5,rows[valid]+.5)
    lon,lat=transform.transform(east,north,direction=TransformDirection.INVERSE)
    x,z=coord(lon,lat)
    return np.column_stack((x,z)),last[valid],float(np.mean(valid)),rows[valid],cols[valid]


def best_fit(points, height, angles, center=None):
    """Robustly fit z = peak - slope * distance across the ridge.

    A second linear fit drops cells affected by dormers, chimney stacks or
    marginal eaves. Medians and upper residuals are still scored on every cell.
    """
    best=None
    for angle in angles:
        normal=np.array([-math.sin(angle),math.cos(angle)])
        v=points@normal
        if center is None:
            lo,hi=np.quantile(v,[.14,.86]); offsets=np.arange(lo,hi+.01,.34)
        else:
            off=center@normal
            offsets=np.arange(off-.50,off+.51,.09)
        if not len(offsets):
            continue
        dist=np.abs(v[None,:]-offsets[:,None])
        X=dist-dist.mean(axis=1)[:,None]
        slope=-(X@(height-height.mean()))/np.maximum(.01,(X*X).sum(axis=1))
        peak=height.mean()+dist.mean(axis=1)*slope
        residual=height[None,:]-peak[:,None]+slope[:,None]*dist
        mask=abs(residual-np.median(residual,axis=1)[:,None])<=.59
        count=np.maximum(mask.sum(axis=1),1)
        mean_x=(dist*mask).sum(axis=1)/count
        mean_y=(height*mask).sum(axis=1)/count
        X=(dist-mean_x[:,None])*mask
        slope=-(X*(height-mean_y[:,None])).sum(axis=1)/np.maximum(.01,(X*X).sum(axis=1))
        peak=mean_y+slope*mean_x
        residual=abs(height[None,:]-peak[:,None]+slope[:,None]*dist)
        median,p83=np.quantile(residual,[.50,.83],axis=1)
        score=median+.70*p83
        score[(slope<.24)|(slope>1.34)|(count<len(height)*.54)]=np.inf
        k=np.argmin(score)
        if np.isfinite(score[k]) and (best is None or score[k]<best[0]):
            best=(score[k],angle,offsets[k]*normal,slope[k],peak[k])
    return best


def fit_roof(xy,height,rows,cols,vertices,coverage):
    origin=np.mean(xy,axis=0)
    points=xy-origin
    # A fixed spatial holdout checks the fit on cells excluded throughout search.
    holdout=(rows+2*cols)%4==0
    if holdout.sum()<4 or (~holdout).sum()<12:
        return None
    rough=best_fit(points[~holdout],height[~holdout],np.deg2rad(np.arange(0,180,5)))
    if rough is None:
        return None
    fine=best_fit(points[~holdout],height[~holdout],rough[1]+np.deg2rad(np.arange(-4,4.1,.5)),rough[2])
    if fine is None:
        return None
    _,ang,ridge,slope,peak=fine
    normal=np.array([-math.sin(ang),math.cos(ang)])
    along=np.array([math.cos(ang),math.sin(ang)])
    v=(points-ridge)@normal
    residual=height-peak+slope*np.abs(v)
    mae=np.mean(np.abs(residual))
    p90=np.quantile(np.abs(residual),.90)
    gain=1-mae/max(.01,np.mean(abs(height-np.median(height))))
    checkpoint=np.mean(np.abs(residual[holdout]))
    if mae>.48 or p90>.95 or checkpoint>.55 or gain<.42:
        return None
    # Each roof plane must be observed over real width and show a decline
    # from ridge to eaves. A lean-to or a flat roof with a chimney cannot pass.
    for sign in [-1,1]:
        side=sign*v>.28
        if np.count_nonzero(side)<max(4,.19*len(v)) or np.quantile(sign*v[side],.85)*slope<.77:
            return None
        v_side=sign*v[side]
        # A party-wall stack can skew ordinary least squares on a short plane.
        # Use the median of slopes separated by at least one raster metre.
        delta=v_side[:,None]-v_side
        separated=delta>1
        if not np.any(separated):
            return None
        height_delta=height[side][:,None]-height[side]
        fitted=np.median(height_delta[separated]/delta[separated])
        if abs(fitted+slope)>.44:
            return None
    # Guard against a small low back wing or a rooftop tree being hidden by
    # low overall error on a large main roof. No full facade on either side
    # or end may have consistently biased heights.
    for axis in [v,points@along]:
        for extreme in [axis<=np.quantile(axis,.20),axis>=np.quantile(axis,.80)]:
            if abs(np.median(residual[extreme]))>.50 or np.mean(abs(residual[extreme])>1.05)>.30:
                return None
    exterior_distance=np.abs((vertices-origin-ridge)@normal)
    if peak-slope*max(exterior_distance)<2.75 or max(exterior_distance)-np.max(abs(v))>2.15:
        return None
    if along[0]<0:
        along=-along
    return {'ridge':[round(float(x),3) for x in origin+ridge]+[round(float(x),6) for x in along],
            'slope':round(float(slope),4),'peak':round(float(peak),3),
            'fit':{'samples':len(height),'coverage':round(coverage,3),'mae':round(float(mae),3),
                   'p90':round(float(p90),3),'flatGain':round(float(gain),3),'holdoutMAE':round(float(checkpoint),3)}}


def compatible_height(tags, peak, rise):
    explicit=parse_len(tags.get('height'))
    roof_height=parse_len(tags.get('roof:height'))
    return ((explicit is None or abs(explicit-peak)<=1.0) and
            (roof_height is None or abs(roof_height-rise)<=.65))


def cowley_rows(lots, records):
    frontages={}
    for ids, start, end in COWLEY_ROWS:
        if any(id not in lots for id in ids):
            continue
        origin=np.array(start)
        axis=np.array(end)-origin
        axis=axis/np.linalg.norm(axis)
        normal=np.array([-axis[1],axis[0]])
        samples=[lots[id][0] for id in ids]
        all_xy=np.concatenate([a[0] for a in samples])
        all_last=np.concatenate([a[1] for a in samples])
        along=(all_xy-origin)@axis
        depth=(all_xy-origin)@normal
        coords=np.column_stack((along,depth))
        # Fit the common street slope and its crest. The last quarter of
        # depth can contain rear extensions on nos. 2–6. Test those cells
        # separately before using the measured ridge on the whole polygon.
        lot_depth=np.median([np.max((lots[id][1]-origin)@normal) for id in ids])
        front=(depth>=.35)&(depth<lot_depth*.75)
        held=np.concatenate([(a[3]+2*a[4])%4==0 for a in samples])
        train=front&~held
        rough=best_fit(coords[train],all_last[train],[0])
        if rough is None:
            continue
        fit=best_fit(coords[train],all_last[train],[0],rough[2])
        if fit is None:
            continue
        _,_,intercept,slope,peak=fit
        crest=intercept[1]
        if not .32*lot_depth<crest<.68*lot_depth:
            continue
        for id in ids:
            sample,vertices,key,ground,tags=lots[id]
            xy,last,coverage,rows,cols=sample
            d=(xy-origin)@normal
            street=(d<crest+.36)&(d>=.35)
            if street.sum()<6 or np.ptp(d[street])<1.7:
                continue
            residual=last-peak+slope*np.abs(d-crest)
            held=(rows+2*cols)%4==0
            if not np.any(held&street) or np.median(abs(residual[street]))>.35 or np.median(abs(residual[held&street]))>.45:
                continue
            # A single high cell at a party wall contributes no extra ridge
            # height. The horizontal end of each front is tied to its own lot.
            edge=origin+np.mean((vertices-origin)@axis)*axis
            representative_peak=peak-ground
            if not compatible_height(tags,representative_peak,slope*crest):
                continue
            frontages[key]={'edge':[round(float(v),3) for v in edge]+[round(float(v),6) for v in axis],
                            'eaves':round(float(representative_peak-slope*crest),2),
                            'peak':round(float(representative_peak),2),'ridgeDepth':round(float(crest),2),
                            'slope':round(float(slope),4),'frontSamples':int(street.sum()),
                            'medianError':round(float(np.median(abs(residual[street]))),3)}
            mae=float(np.mean(abs(residual)))
            p90=float(np.quantile(abs(residual),.9))
            validation=float(np.mean(abs(residual[held])))
            gain=1-mae/max(.01,np.mean(abs(last-np.median(last))))
            rear=d>crest+.5
            if rear.sum()<4 or mae>.45 or p90>.83 or validation>.55 or gain<.43 or np.median(abs(residual[rear]))>.42:
                # Publish a coarse rear cross-section rather than extending the
                # measured street pitch. This is the last observed 1.25 m of
                # roof, not a claim to have located an exact gutter or junction.
                back=d>=np.max(d)-1.25
                max_depth=float(np.max((vertices-origin)@normal))
                if back.sum()>=3 and max_depth-np.max(d)<1.55 and np.ptp((xy[back]-origin)@axis)>1:
                    heights=last[back]-ground
                    frontages[key]['rear']={'depth':round(float(np.median(d[back])),2),
                                            'height':round(float(np.median(heights)),2),
                                            'footprintDepth':round(max_depth,2),'samples':int(back.sum()),
                                            'range':[round(float(v),2) for v in (np.min(heights),np.max(heights))]}
                continue
            ridge=edge+normal*crest
            records[key]={'ridge':[round(float(v),3) for v in ridge]+[round(float(v),6) for v in axis],
                          'slope':round(float(slope),4),'peak':round(float(representative_peak),3),
                          'fit':{'method':'terrace','row':ids,'samples':len(xy),'rowSamples':int(train.sum()),
                                 'coverage':round(coverage,3),'mae':round(mae,3),'p90':round(p90,3),
                                 'flatGain':round(float(gain),3),'holdoutMAE':round(validation,3)}}
    return dict(sorted(frontages.items()))


def build(cache):
    # Read only previously downloaded and verified public data.
    sources=[(terrain.TIFF,terrain.CHECKSUM), (terrain.GRID,'5d6ed64d2119952c4c559fa1fccbc594b6520fc3ec3ef2fc10be13202c4384fa')]
    sources.extend((SURFACES[ret][1],SURFACES[ret][2]) for ret in ('last','first'))
    for name,checksum in sources:
        if not (cache/name).is_file() or terrain.digest(cache/name)!=checksum:
            raise ValueError(f'Missing or unverified cached source {name}')
    datadir.append_data_dir(str(cache))
    group=TransformerGroup('EPSG:4258','EPSG:27700',always_xy=True)
    if not group.best_available or '(2)' not in group.transformers[0].description:
        raise ValueError('OSTN15 required')
    transform=group.transformers[0]
    with gzip.open(SRC) as f:
        osm={e['type'][0]+str(e['id']):e.get('tags',{}) for e in json.load(f)['elements']}
    world=json.loads(OUT.read_text())
    lat0,lon0=world['origin']; kz=EARTH_R*math.pi/180; kx=kz*math.cos(math.radians(lat0))
    street=unary_union([LineString(np.array(r['p']).reshape(-1,2)) for r in world['roads']
                        if r.get('n') is not None and world['names'][r['n']] in STREETS and r['k']<=2])
    foundation=terrain_foundation()
    xmin,zmin,xmax,zmax=world['bounds']
    authored={id for f in world['mapFeatures'] for id in f.get('osmIds',[])}
    records={}; lots={}
    paired={id for ids,_,_ in COWLEY_ROWS for id in ids}
    with ExitStack() as stack:
        rasters=[stack.enter_context(rasterio.open(cache/name)) for name,_ in (sources[0],*sources[2:])]
        if any((r.crs,r.transform,r.shape)!=(rasters[0].crs,rasters[0].transform,rasters[0].shape) for r in rasters[1:]):
            raise ValueError('The 1 m EA grids must be co-registered')
        for b in world['buildings']:
            id=b['id']; tags=osm[id]
            # No. 14 is explicitly mapped as building=yes, building:use=residential
            # and addr:housenumber=14. The compact extract retains its ID and outline.
            is_house=tags.get('building') in DWELLINGS or (id=='w130878030' and tags.get('building')=='yes')
            if id in authored or not is_house or len(b['r'])!=1 or b.get('m'):
                continue
            if 'building:part' in tags or tags.get('roof:shape','gabled') not in ('gabled','pitched'):
                continue
            vertices=np.array(b['r'][0]).reshape(-1,2)
            footprint=Polygon(vertices)
            if not footprint.is_valid or not 21<=footprint.area<=750:
                continue
            x,z=footprint.centroid.coords[0]
            if not (max(32,xmin)<=x<=xmax and zmin<=z<=zmax) or footprint.distance(street)>18:
                continue
            east,north=transform.transform(lon0+vertices[:,0]/kx,lat0-vertices[:,1]/kz)
            samples=collect(rasters,Polygon(np.column_stack((east,north))),transform,
                            lambda lon,lat:((lon-lon0)*kx,(lat0-lat)*kz),12 if id in paired else 16)
            if samples is None:
                continue
            xy,last,coverage,rows,cols=samples
            key=survey_key(id,b['r'])
            ground=foundation(vertices)
            if id in paired:
                lots[id]=(samples,vertices,key,ground,tags)
            fitted=fit_roof(xy,last-ground,rows,cols,vertices,coverage)
            if fitted:
                x,z,dx,dz=fitted['ridge']
                drop=fitted['slope']*np.max(abs((vertices[:,0]-x)*dz-(vertices[:,1]-z)*dx))
                if compatible_height(tags,fitted['peak'],drop):
                    records[key]=fitted
    frontages=cowley_rows(lots,records)
    for key,points in STACKS.items():
        if key in records:
            records[key]['stacks']=points
    metadata={'source':'Environment Agency 2022 1 m LiDAR composite, SP50nw, P_10719',
              'localSurveyDate':'2020-03-15','ground':terrain.TILE,'lastReturn':BASE+'last_return_dsm/2022/1/SP5005',
              'firstReturn':BASE+'first_return_dsm/2022/1/SP5005',
              'attribution':'© Environment Agency copyright and/or database right 2022. All rights reserved.',
              'licence':'https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/',
              'datum':'Peak in metres above the median footprint-vertex elevation on the packaged Oxford DTM.',
              'model':'ridge=[worldX,worldZ,unitX,unitZ]; peak minus slope times perpendicular distance from ridge.',
              'diagnostics':'coverage is the usable interior fraction, residuals in metres; flatGain is the fractional MAE reduction relative to a constant median, holdoutMAE uses a fixed spatial quarter of cells.'}
    metadata['frontages']='Cowley Road terrace street slope only: edge=[worldX,worldZ,unitX,unitZ] along the street, ridgeDepth is the horizontal distance inland; eaves and peak in metres above the local foundation.'
    metadata['rear']='Optional median depth and height of the last 1.25 m of observed roof, with sample count and observed range; an approximate cross-section, not a surveyed gutter level.'
    metadata['terraceSource']='https://www.oxford.gov.uk/downloads/file/114/st-clements-and-iffley-road-conservation-area-appraisal#page=17'
    metadata['stacks']='Reviewed Cowley Road ridge stacks [worldX,worldZ,approximate height above fitted plane]. EA 2020 crest returns, corroborated by the 2014 EA vertical photograph and Oxford City Council appraisal, figure 52.'
    payload={'metadata':metadata,'buildings':dict(sorted(records.items())),'frontages':frontages}
    TARGET.write_text(json.dumps(payload,ensure_ascii=False,separators=(',',':'))+'\n')
    print(f'{len(records)} measured two-pitch street roofs, {len(frontages)} measured Cowley Road fronts')


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache',required=True,type=Path)
    build(parser.parse_args().cache.resolve())
