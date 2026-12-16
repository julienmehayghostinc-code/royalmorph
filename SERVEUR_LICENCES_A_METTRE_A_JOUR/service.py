"""Private vendor service. Deploy behind HTTPS, not in the customer installer."""
import os,re,json,hashlib,hmac,base64,urllib.request,urllib.parse,urllib.error
from http import HTTPStatus
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat
def jsonify(**kwargs):return kwargs

def enc(b):return base64.urlsafe_b64encode(b).decode().rstrip('=')
def dec(s):return base64.urlsafe_b64decode(s+'='*(-len(s)%4))
class ConfigError(ValueError):
    def __init__(self, names):
        self.names = names
        super().__init__('Invalid configuration')
def settings():
    mode=os.environ.get('RM_MODE','test').strip()
    key=os.environ.get('STRIPE_SECRET_KEY','').strip()
    price=os.environ.get('STRIPE_PRICE_ID','').strip()
    base=os.environ.get('RM_PUBLIC_URL','').strip().rstrip('/')
    private=os.environ.get('RM_SIGNING_KEY','').strip()
    errors=[]
    if mode not in ('test','live'):errors.append('RM_MODE')
    if not re.fullmatch(r'(?:sk|rk)_'+re.escape(mode)+r'_[A-Za-z0-9_]+',key):errors.append('STRIPE_SECRET_KEY')
    if not re.fullmatch(r'price_[A-Za-z0-9]+',price):errors.append('STRIPE_PRICE_ID')
    try:
        u=urllib.parse.urlparse(base)
        if u.scheme!='https' or not u.hostname or u.username or u.password or u.query or u.fragment or any(c.isspace() for c in base):raise ValueError()
    except ValueError:errors.append('RM_PUBLIC_URL')
    try:
        if not re.fullmatch(r'[A-Za-z0-9_-]{43}',private):raise ValueError()
        signing=Ed25519PrivateKey.from_private_bytes(dec(private))
    except (ValueError,TypeError):errors.append('RM_SIGNING_KEY')
    if errors:raise ConfigError(errors)
    return mode,key,price,base,signing
def stripe(path,fields=None,idem=None):
    mode,key,_,_,_=settings(); headers={'Authorization':'Bearer '+key,'Stripe-Version':'2024-06-20'}
    if idem:headers['Idempotency-Key']=idem
    data=urllib.parse.urlencode(fields).encode() if fields is not None else None
    with urllib.request.urlopen(urllib.request.Request('https://api.stripe.com/v1/'+path,data=data,headers=headers),timeout=10) as r:return json.load(r)
def identity(obj):
    if not isinstance(obj,dict):raise ValueError()
    i=obj.get('installation','');t=obj.get('claim','')
    if not isinstance(i,str) or not re.fullmatch(r'[a-f0-9]{32}',i) or not isinstance(t,str) or not re.fullmatch(r'[A-Za-z0-9_-]{43}',t):raise ValueError()
    return i,hashlib.sha256(t.encode()).hexdigest()
def issue(sid,i,mode,key):
    raw=json.dumps({'product':'RoyalMorphDesktop','edition':'Professional','mode':mode,'installation':i,'id':sid},sort_keys=True,separators=(',',':')).encode();return enc(raw)+'.'+enc(key.sign(raw))
def checkout(obj):
    try:
        i,digest=identity(obj);mode,_,price,base,_=settings();p=stripe('prices/'+price)
        if not (p.get('active') is True and p.get('livemode')==(mode=='live') and p.get('type')=='one_time' and p.get('unit_amount')==1990 and p.get('currency')=='eur'):return jsonify(error='Price not configured for EUR 19.90'),503
        session=stripe('checkout/sessions',{'mode':'payment','line_items[0][price]':price,'line_items[0][quantity]':'1','managed_payments[enabled]':'false','payment_method_types[0]':'card','success_url':base+'/merci','cancel_url':base+'/annule','client_reference_id':i,'metadata[rm_claim_hash]':digest,'metadata[rm_product]':'RoyalMorphDesktop','locale':'en' if obj.get('language')=='en' else 'fr'},'rm-'+digest)
        if session.get('livemode')!=(mode=='live'):raise ValueError()
        return jsonify(session=session['id'],url=session['url'])
    except (ValueError,TypeError,KeyError):return jsonify(error='Invalid request or configuration'),400
    except Exception:return jsonify(error='Payment service unavailable'),503
def claim(obj):
    try:
        i,digest=identity(obj);mode,_,price,_,key=settings();sid=obj.get('session','')
        if not isinstance(sid,str) or not re.fullmatch(r'cs_'+mode+r'_[A-Za-z0-9]+',sid):raise ValueError()
        s=stripe('checkout/sessions/'+sid);m=s.get('metadata') or {}
        if not (s.get('id')==sid and s.get('client_reference_id')==i and hmac.compare_digest(str(m.get('rm_claim_hash','')),digest) and m.get('rm_product')=='RoyalMorphDesktop' and s.get('livemode')==(mode=='live') and s.get('mode')=='payment'):return jsonify(error='Invalid claim'),403
        if s.get('status')=='expired':return jsonify(status='expired')
        if not (s.get('status')=='complete' and s.get('payment_status')=='paid'):return jsonify(status='pending')
        if s.get('currency')!='eur' or s.get('amount_total')!=1990:return jsonify(error='Wrong payment amount'),409
        lines=stripe('checkout/sessions/'+sid+'/line_items').get('data',[])
        if len(lines)!=1 or lines[0].get('quantity')!=1 or (lines[0].get('price') or {}).get('id')!=price:return jsonify(error='Wrong product'),409
        pi=stripe('payment_intents/'+s['payment_intent']);charge=stripe('charges/'+pi['latest_charge'])
        if pi.get('status')!='succeeded' or pi.get('amount_received')!=1990 or pi.get('currency')!='eur' or charge.get('amount_refunded',0)>0 or charge.get('disputed'):return jsonify(error='Payment not eligible'),409
        return jsonify(status='paid',code=issue(sid,i,mode,key))
    except (ValueError,TypeError,KeyError):return jsonify(error='Invalid request or configuration'),400
    except Exception:return jsonify(error='Payment service unavailable'),503
def merci():return '<meta charset=utf-8><title>RoyalMorph</title><h1>Merci / Thank you</h1><p>Retournez dans RoyalMorph et vérifiez votre paiement. / Return to RoyalMorph to check your payment.</p>'
def annule():return '<meta charset=utf-8><title>RoyalMorph</title><h1>Paiement interrompu / Checkout interrupted</h1><p>Retournez dans RoyalMorph / Return to RoyalMorph.</p>'
def health():
    try: mode,*_=settings();return jsonify(mode=mode,ready=True)
    except ConfigError as e:return jsonify(ready=False,configuration_errors=e.names),503
    except Exception:return jsonify(ready=False),503

# WSGI entry point (Gunicorn). JSON responses are deliberately small and no-store.
def _desktop_app(environ,start_response):
    method=environ.get('REQUEST_METHOD');path=environ.get('PATH_INFO');kind='application/json; charset=utf-8'
    try:
        if method=='POST' and path in ('/v1/checkout','/v1/claim'):
            n=int(environ.get('CONTENT_LENGTH') or '0')
            if not 0<n<=4096: result=({'error':'Invalid request size'},400)
            elif environ.get('CONTENT_TYPE','').split(';')[0]!='application/json':result=({'error':'JSON required'},415)
            else:
                obj=json.loads(environ['wsgi.input'].read(n));result=(checkout if path.endswith('checkout') else claim)(obj)
        elif method=='GET' and path=='/health':result=health()
        elif method=='GET' and path in ('/merci','/annule'):
            kind='text/html; charset=utf-8';result=(merci if path=='/merci' else annule)()
        else:result=({'error':'Not found'},404)
    except (ValueError,TypeError):result=({'error':'Invalid request'},400)
    except Exception:result=({'error':'Service unavailable'},503)
    data,status=result if isinstance(result,tuple) else (result,200)
    body=(data if isinstance(data,str) else json.dumps(data)).encode('utf-8')
    start_response(str(status)+' '+HTTPStatus(status).phrase,[('Content-Type',kind),('Content-Length',str(len(body))),('Cache-Control','no-store'),('X-Content-Type-Options','nosniff'),('Referrer-Policy','no-referrer')]);return [body]

# V23 Web Edition: retain all desktop routes and payment checks above unchanged.
# Only the public RoyalMorph site can access the new browser API cross-origin.
WEB_ORIGINS = frozenset(("https://royalmorph.com", "https://www.royalmorph.com"))
WEB_PATHS = frozenset(("/v1/web-config", "/v1/checkout", "/v1/claim"))

def app(environ,start_response):
    path=environ.get("PATH_INFO","")
    method=environ.get("REQUEST_METHOD","")
    origin=environ.get("HTTP_ORIGIN","")
    if path not in WEB_PATHS:
        return _desktop_app(environ,start_response)
    cors=[("Vary","Origin")]
    if origin in WEB_ORIGINS:
        cors += [("Access-Control-Allow-Origin",origin)]
    def respond(data,status,extra=()):
        body=json.dumps(data).encode("utf-8") if status!=204 else b""
        headers=[("Content-Type","application/json; charset=utf-8"),("Content-Length",str(len(body))),("Cache-Control","no-store"),("X-Content-Type-Options","nosniff"),("Referrer-Policy","no-referrer")]+cors+list(extra)
        start_response(str(status)+" "+HTTPStatus(status).phrase,headers)
        return [body]
    if origin and origin not in WEB_ORIGINS:
        return respond({"error":"Origin not allowed"},403)
    if method=="OPTIONS":
        if origin not in WEB_ORIGINS:return respond({"error":"Origin not allowed"},403)
        wanted="GET" if path=="/v1/web-config" else "POST"
        headers={x.strip().lower() for x in environ.get("HTTP_ACCESS_CONTROL_REQUEST_HEADERS","").split(",") if x.strip()}
        if environ.get("HTTP_ACCESS_CONTROL_REQUEST_METHOD")!=wanted or not headers.issubset({"content-type"}):
            return respond({"error":"Invalid preflight"},403)
        return respond({},204,[("Access-Control-Allow-Methods",wanted+", OPTIONS"),("Access-Control-Allow-Headers","Content-Type"),("Access-Control-Max-Age","600")])
    if path=="/v1/web-config":
        if method!="GET":return respond({"error":"Method not allowed"},405)
        try:
            mode,_,_,_,signing=settings()
            if mode!="live":return respond({"ready":False,"mode":mode},503)
            public=enc(signing.public_key().public_bytes(Encoding.Raw,PublicFormat.Raw))
            return respond({"ready":True,"mode":"live","public_key":public,"price_cents":1990,"currency":"EUR"},200)
        except Exception:
            return respond({"ready":False},503)
    def with_cors(status,headers,exc_info=None):
        return start_response(status,headers+cors,exc_info) if exc_info else start_response(status,headers+cors)
    return _desktop_app(environ,with_cors)
