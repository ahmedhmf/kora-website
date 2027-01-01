// Local-only browser test against the built SPA and synthetic API. No real network calls or orders.
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {readFile,stat} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const root=resolve('dist/kora-web-site/browser'),origin='http://127.0.0.1:4200';
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2'};
const server=createServer(async(req,res)=>{
 try{
  const path=new URL(req.url,origin).pathname;
  if(path==='/checkout-sitekey.php') {res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify({siteKey:'fixture-site-key'}));}
  let file=resolve(root,'.'+path);
  if(file!==root&&!file.startsWith(root+sep)){res.writeHead(403);return res.end();}
  const info=await stat(file).catch(()=>null);
  if(!info?.isFile())file=resolve(root,'index.csr.html');
  if(extname(file)==='.php'){res.writeHead(404);return res.end();}
  res.writeHead(200,{'Content-Type':types[extname(file)]??'application/octet-stream','Cache-Control':'no-store'});
  res.end(await readFile(file));
 }catch{res.writeHead(500);res.end();}
});
const mock=spawn(process.execPath,['tools/storefront-mock.mjs'],{env:{...process.env,KORA_MOCK_CHECKOUT:'1',KORA_MOCK_BUNDLES:'1'},stdio:['ignore','pipe','inherit']});
let browser;
const waitReady=new Promise((resolve,reject)=>{
 const timer=setTimeout(()=>reject(Error('Fixture API did not start')),10000);
 mock.stdout.on('data',data=>{if(String(data).includes('Local KORA fixture API')){clearTimeout(timer);resolve();}});
 mock.once('exit',code=>{clearTimeout(timer);reject(Error('Fixture API exited: '+code));});
});
try{
 await waitReady;await new Promise((ok,fail)=>{server.once('error',fail);server.listen(4200,'127.0.0.1',ok);});
 browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox']});
 const assertLayout=async(page,label)=>{
  await page.waitForTimeout(100);
  const metrics=await page.evaluate(()=>({viewport:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,dir:document.querySelector('.store')?.dir}));
  assert.ok(metrics.scroll<=metrics.viewport+2,label+' horizontal overflow: '+metrics.scroll+' > '+metrics.viewport);
  assert.equal(metrics.dir,label.startsWith('ar ')?'rtl':'ltr',label+' language direction');
  console.log(label+': '+metrics.viewport+'px, direction '+metrics.dir);
 };
 for(const [width,locale] of [[320,'en'],[390,'ar'],[1440,'en']]){
  const context=await browser.newContext({viewport:{width,height:900},locale:locale==='ar'?'ar-EG':'en-US'});
  const page=await context.newPage();const errors=[];page.on('pageerror',err=>errors.push(err.message));
  const customerFixture={id:'fixture-customer',email:'fixture@example.com',name:'Fixture Customer',phone:null,revision:1,verifiedAt:'2026-01-01'};
  let customerSession=null;
  // Disable all real external traffic, including analytics and live Turnstile/API.
  await context.route('**/*',async route=>{
   const url=new URL(route.request().url());
   if(url.origin===origin)return route.continue();
   if(url.hostname==='challenges.cloudflare.com')return route.fulfill({contentType:'text/javascript',body:"window.turnstile={render:(el,o)=>{el.textContent='Synthetic verification';queueMicrotask(()=>o.callback('fixture-proof'));return 'fixture'},remove:()=>{}};"});
   if(url.origin==='https://world.korafc.com'&&url.pathname.startsWith('/api/storefront/v1/')){
    const target=url.pathname.replace(/^\/api/,'')+url.search;
    const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Credentials':'true','Access-Control-Allow-Methods':'GET,POST,OPTIONS','Access-Control-Allow-Headers':'Content-Type,Authorization'};
    if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers});
    // Exercise live client with synthetic bundle, account and support configuration.
    if(target.startsWith('/storefront/v1/account/session'))return route.fulfill({json:{enabled:true,emailAvailable:true,profile:customerSession},headers});
    if(target==='/storefront/v1/account/register'||target==='/storefront/v1/account/reset'){
     const body=route.request().postDataJSON();assert.equal(body.email,'fixture@example.com');assert.equal(body.locale,locale);assert.ok(body.turnstileToken);
     return route.fulfill({json:{ok:true},headers});
    }
    if(target==='/storefront/v1/account/login'){
     const body=route.request().postDataJSON();
     if(body.email!=='fixture@example.com'||body.password!=='fixture-password')return route.fulfill({status:401,json:{message:'Invalid credentials'},headers});
     customerSession=customerFixture;return route.fulfill({json:{profile:customerSession},headers});
    }
    if(target==='/storefront/v1/account/logout'){customerSession=null;return route.fulfill({json:{ok:true},headers});}
    if(target.startsWith('/storefront/v1/account/orders?'))return route.fulfill({json:{items:[],nextOffset:null},headers});
    if(target==='/storefront/v1/account/addresses')return route.fulfill({json:{items:[],regions:[]},headers});
    if(target.startsWith('/storefront/v1/support/config'))return route.fulfill({json:{enabled:true,guestAvailable:true},headers});
    if(target.startsWith('/storefront/v1/merchandising')){
     const lang=url.searchParams.get('locale')==='ar'?'ar':'en';
     const item=async(slug)=>{const d=await (await fetch('http://localhost:3000/storefront/v1/products/'+slug+'?locale='+lang)).json(),v=d.variants[0],i=d.media[0];return {slug,productId:v.productId,quantity:1,name:d.name,size:v.size,color:v.color,unitPriceMinor:v.price.amountMinor,maxOrderQuantity:v.maxOrderQuantity,image:{path:i.path,alt:i.alt}};};
     const first=await item('fixture-1'),second=await item('fixture-3'),retailMinor=first.unitPriceMinor+second.unitPriceMinor;
     return route.fulfill({json:{enabled:true,bundles:[{id:1,name:lang==='ar'?'مجموعة تجريبية':'Fixture bundle',description:'',retailMinor,priceMinor:retailMinor-1000,discountMinor:1000,maxSets:5,components:[first,second]}],related:[{slug:second.slug,name:second.name,image:second.image,priceMinor:second.unitPriceMinor,variantCount:1,quickAdd:second}]},headers});
    }
    const response=await route.fetch({url:'http://localhost:3000'+target,headers:{...route.request().headers(),origin},maxRedirects:0});
    return route.fulfill({response,headers:{...response.headers(),...headers}});
   }
   return route.abort();
  });
  const shop=locale==='ar'?'/ar/shop':'/shop';
  await page.goto(origin+shop);
  await page.locator('a[href="'+shop+'/fixture-1"]').first().waitFor({state:'visible'});
  await page.locator('app-merchandising .offer').first().waitFor({state:'visible'});
  await assertLayout(page,locale+' '+width+' shop');
  const ballMedia=page.locator('.product[href="'+shop+'/fixture-1"] app-store-media');
  await ballMedia.locator('img.rotation-poster').waitFor({state:'visible'});
  assert.match(await ballMedia.locator('img').getAttribute('src'),/000000000110\/poster$/);
  await ballMedia.hover();
  const canvas=ballMedia.locator('canvas[data-frame]');
  await canvas.waitFor({state:'visible'});
  await page.waitForFunction(()=>document.querySelector('.product app-store-media canvas[data-frame]')?.dataset.frame!=='0');
  await page.mouse.move(0,0);
  const frozen=await canvas.getAttribute('data-frame');
  await page.waitForTimeout(500);
  assert.equal(await canvas.getAttribute('data-frame'),frozen,'mouse leave freezes the displayed frame');
  await ballMedia.hover();
  await page.waitForFunction(previous=>document.querySelector('.product app-store-media canvas[data-frame]')?.dataset.frame!==previous,frozen);
  await page.mouse.move(0,0);
  console.log(locale+' '+width+' rotation pauses and resumes');
  await page.locator('a[href="'+shop+'/fixture-1"]').first().click();
  await page.locator('app-product-page .detail-grid').waitFor({state:'visible'});
  assert.equal(await page.locator('app-ball-technology').count(),0,'classic PDP unchanged');
  await page.locator('app-merchandising .offer').first().waitFor({state:'visible'});
  await assertLayout(page,locale+' '+width+' product');
  await page.getByRole('button',{name:locale==='ar'?'أضف المجموعة للسلة':'Add bundle to cart',exact:true}).click();
  await page.locator('a.cart-link').click();
  await page.locator('.cart-item').first().waitFor({state:'visible'});
  assert.equal(await page.locator('.cart-item').count(),2,'atomic bundle components');
  await page.locator('a[href="/checkout"]').first().waitFor({state:'visible'});
  await assertLayout(page,locale+' '+width+' cart');
  await page.locator('a[href="/checkout"]').first().click();
  await page.locator('select[name="governorate"]').waitFor({state:'visible'});
  await page.locator('input[name="name"]').fill('Synthetic fixture');
  await page.locator('input[name="phone"]').fill('0100000000'+(width===320?'1':width===390?'2':'3'));
  await page.locator('select[name="governorate"]').selectOption('Cairo');
  await page.locator('input[name="city"]').fill('Cairo');
  await page.locator('textarea[name="address"]').fill('Synthetic fixture street 12');
  await page.getByText(locale==='ar'?'مجموعة تجريبية × 1':'Fixture bundle × 1',{exact:false}).first().waitFor({state:'visible'});
  await page.locator('input[name="accepted"]').check();
  await assertLayout(page,locale+' '+width+' checkout');
  // A complete mock COD submission tests the client and recovery flow. No live order is created.
  const submit=page.locator('button[type="submit"].primary');
  await submit.waitFor({state:'visible'});
  await page.waitForFunction(()=>!document.querySelector('button[type="submit"].primary')?.disabled);
  await submit.click();
  await page.waitForURL('**/order');
  await page.getByText(/KORA-\d+/).first().waitFor({state:'visible'});
  await assertLayout(page,locale+' '+width+' tracking');
  for(const path of ['/account','/support']){
   await page.goto(origin+path);await page.locator('.store').waitFor({state:'visible'});await page.waitForTimeout(350);
   await assertLayout(page,locale+' '+width+' '+path.slice(1));
   if(path==='/account'){
    await page.locator('#account-email').waitFor({state:'visible'});
    await page.locator('#account-email').fill('fixture@example.com');
    await page.locator('#account-password').fill('fixture-password');
    await page.locator('.password-toggle').click();
    // Angular renders signal changes asynchronously; wait for both visible states.
    await page.locator('#account-password[type="text"]').waitFor({state:'visible'});
    await page.locator('.password-toggle').click();
    await page.locator('#account-password[type="password"]').waitFor({state:'visible'});
    await page.locator('.auth-primary').click();
    await page.locator('.welcome').waitFor({state:'visible'});
    assert.match(await page.locator('.welcome').textContent(),/Fixture Customer/);
    await page.locator('.welcome button').click();
    await page.locator('.auth-switch').waitFor({state:'visible'});
    await page.locator('.auth-switch button').nth(1).click();
    await page.locator('#account-password').waitFor({state:'detached'});
    await page.locator('#account-email').fill('fixture@example.com');
    await page.locator('form .auth-primary:enabled').waitFor({state:'visible'});
    await page.locator('form .auth-primary').click();
    await page.locator('.email-confirmation').waitFor({state:'visible'});
    assert.match(await page.locator('.email-confirmation').textContent(),/fixture@example.com/);
    await assertLayout(page,locale+' '+width+' registration verification');
    await page.locator('.auth-inner > .auth-link').click();
    await page.locator('.forgot').click();
    await page.locator('#account-password').waitFor({state:'detached'});
    await page.locator('#account-email').fill('fixture@example.com');
    await page.locator('form .auth-primary:enabled').waitFor({state:'visible'});
    await page.locator('form .auth-primary').click();
    await page.locator('.email-confirmation').waitFor({state:'visible'});
    await assertLayout(page,locale+' '+width+' reset verification');
   }
  }
  const preview=locale==='ar'?'/ar/shop-preview':'/shop-preview';
  await page.goto(origin+shop);
  const pilot=page.locator('.arena-pilot a');
  await pilot.waitFor({state:'visible'});
  assert.equal(await pilot.getAttribute('href'),preview);
  assert.equal(await pilot.getAttribute('rel'),'nofollow');
  assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'),'https://korafc.com'+shop);
  await pilot.click();
  await page.waitForURL(origin+preview);
  await page.locator('.pitch-ball').first().waitFor({state:'visible'});
  assert.equal(await page.locator('.product-grid,.arena-experience,.spotlight-panel').count(),0,'no area below the pitch');
  assert.equal(await page.locator('.stage .category-nav').count(),1,'filters live on the pitch');
  assert.equal(await page.locator('.arena').getAttribute('dir'),locale==='ar'?'rtl':'ltr');
  assert.match(await page.locator('meta[name="robots"]').getAttribute('content'),/noindex/);
  const previewLayout=await page.evaluate(()=>({viewport:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
  assert.ok(previewLayout.scroll<=previewLayout.viewport+2,'arena horizontal overflow');
  assert.equal(await page.locator('.pitch-ball').first().getAttribute('href'),preview+'/fixture-1');
  await page.waitForFunction(()=>{const photo=document.querySelector('img.pitch-photo');return photo?.complete && photo.naturalWidth>0;});
  const cameraLayout=await page.evaluate(()=>{
   const stage=document.querySelector('app-arena-pitch .stage').getBoundingClientRect();
   const title=document.querySelector('#arena-title').getBoundingClientRect();
   const photo=document.querySelector('img.pitch-photo');
   return {width:stage.width,viewport:document.documentElement.clientWidth,stageTop:stage.top,titleTop:title.top,
    photoWidth:photo.naturalWidth,photoHeight:photo.naturalHeight,stageHeight:stage.height,viewportHeight:window.innerHeight,
    headerTop:document.querySelector('.arena-header').getBoundingClientRect().top,
    headerBottom:document.querySelector('.arena-header').getBoundingClientRect().bottom,
    footerTop:document.querySelector('.arena footer').getBoundingClientRect().top};
  });
  assert.ok(Math.abs(cameraLayout.width-cameraLayout.viewport)<=2,'stadium is full width');
  assert.ok(cameraLayout.stageHeight>=cameraLayout.viewportHeight-2,'stadium fills the viewport height');
  assert.ok(Math.abs(cameraLayout.stageTop-cameraLayout.headerTop)<=2,'navigation overlays the stadium');
  assert.ok(cameraLayout.titleTop>=cameraLayout.headerBottom,'title clears navigation');
  assert.ok(cameraLayout.footerTop>=cameraLayout.stageTop+cameraLayout.viewportHeight-2,'footer below the pitch viewport');
  assert.ok(cameraLayout.titleTop>=cameraLayout.stageTop,'title over stadium');
  assert.ok(cameraLayout.photoWidth>1000 && cameraLayout.photoHeight>600,'photographic stadium loaded');
  await page.locator('.lineup-next').click();
  await page.locator('.pitch-ball[href="'+preview+'/fixture-4"]').waitFor({state:'visible'});
  await page.locator('.lineup-next').click();
  await page.locator('.lineup-next:not([disabled])').waitFor({state:'visible'});
  await page.locator('.lineup-next').click();
  await page.locator('.pitch-ball[href="'+preview+'/fixture-5"]').waitFor({state:'visible'});
  await page.locator('.lineup-prev').click();
  await page.locator('.pitch-ball[href="'+preview+'/fixture-1"]').waitFor({state:'visible'});
  console.log(locale+' '+width+' ground-level Arena: realistic stadium image, pitch-only catalog and paging verified');
  const noPitchOverlap = await page.evaluate(()=>{
   const controls = document.querySelector('.scene-controls').getBoundingClientRect();
   return [...document.querySelectorAll('.variants-trigger')].every(button=>button.getBoundingClientRect().bottom<=controls.top);
  });
  assert.ok(noPitchOverlap,'lineup actions must stay above pagination');
  const frontBall=page.locator('.pitch-ball[data-variant-id="10"] app-store-media');
  await frontBall.locator('img.rotation-poster').waitFor({state:'visible'});
  assert.match(await frontBall.locator('img').getAttribute('src'),/000000000110\/poster$/,'front ball uses actual first variant');
  assert.equal(await page.locator('.rear-ball[data-variant-id="10"]').count(),0,'front variant is not duplicated as rear ball');
  const colourCluster=page.locator('.model-cluster:has(.pitch-ball[data-variant-id="10"])');
  assert.equal(await colourCluster.locator('.rear-ball').count(),2,'three distinct colours, not five SKUs');
  assert.deepEqual((await colourCluster.locator('[data-colour]').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('data-colour')))).sort(),['Black','Blue','White / Red']);

  const rear = page.locator('.rear-ball[data-variant-id="11"]');
  await rear.waitFor({state:'visible'});
  assert.match(await rear.locator('img').getAttribute('src'),/000000000111\/poster$/,'main pitch uses assigned variant rotation poster');
  assert.match(await page.locator('.variants-trigger[data-slug="fixture-1"]').textContent(),locale==='ar'?/الألوان: ٣ · المقاسات: ٣/:/3 colours · 3 sizes/,'distinct colour and size counts');
  // Click an exposed edge rather than the deliberately overlapped centre.
  const exposed = await rear.evaluate(button=>{
    const rect=button.getBoundingClientRect();
    for (const x of [.85,.9,.75,.5,.25,.15,.1,.05]) for (const y of [.35,.2,.15,.1,.05,.5,.65]) {
      const px=rect.width*x,py=rect.height*y;
      if (button.contains(document.elementFromPoint(rect.left+px,rect.top+py))) return {x:px,y:py};
    }
    return null;
  });
  assert.ok(exposed,'rear variant has an exposed interactive area');
  await rear.click({position:exposed});
  const layeredDrawer=page.locator('dialog.shopping-drawer[open]');
  await layeredDrawer.locator('#quick-variant').waitFor({state:'visible'});
  assert.equal(await layeredDrawer.locator('#quick-variant').inputValue(),'11','rear ball opens exact revalidated SKU');
  await layeredDrawer.locator('.close').click();
  await page.locator('.variants-trigger[data-slug="fixture-1"]').click();
  await page.locator('.variant-ball[data-variant-id="10"]').waitFor({state:'visible'});
  assert.equal(await page.locator('.variant-ball').count(),3);
  assert.match(await page.locator('.variant-ball[data-variant-id="11"] img').getAttribute('src'),/000000000111\/poster$/,'assigned variant rotation poster');
  assert.match(await page.locator('.variant-ball[data-variant-id="10"] img').getAttribute('src'),/000000000110\/poster$/,'first SKU uses its own rotation');
  const staticBall=page.locator('.variant-ball[data-variant-id="12"] app-store-media');
  assert.match(await staticBall.locator('img').getAttribute('src'),/000000000010/,'static photo fallback for SKU without GIF');
  await staticBall.hover({force:true});
  assert.equal(await staticBall.locator('canvas').count(),0,'static SKU has no animation canvas');
  assert.equal(await page.locator('.variant-ball[data-variant-id="12"]').isDisabled(),true);
  await page.locator('.lineup-next').click();
  await page.locator('.variant-ball[data-variant-id="14"]').waitFor({state:'visible'});
  assert.equal(await page.locator('.variant-ball').count(),2);
  assert.equal(await page.locator('.lineup-next').isDisabled(),true);
  await page.locator('.lineup-prev').click();
  await page.locator('.variant-ball[data-variant-id="11"]').waitFor({state:'visible'});
  await page.locator('.variant-toolbar .inspect').click();
  const viewer=page.locator('dialog.viewer[open]');
  await viewer.waitFor({state:'visible'});
  await viewer.locator('.thumbs button').first().waitFor({state:'visible'});
  assert.equal(await viewer.getAttribute('dir'),locale==='ar'?'rtl':'ltr');
  assert.match(await viewer.locator('.position').textContent(),/1 \/ 3/);
  await viewer.locator('.controls button').nth(1).click();
  await viewer.locator('.position').filter({hasText:'2 / 3'}).waitFor({state:'visible'});
  await viewer.locator('.stage').focus();
  await page.keyboard.press('ArrowRight');
  await viewer.locator('.position').filter({hasText:'3 / 3'}).waitFor({state:'visible'});
  await page.keyboard.press('Escape');
  await viewer.waitFor({state:'detached'});
  await page.waitForFunction(()=>document.activeElement===document.querySelector('.variant-toolbar .inspect'));
  console.log(locale+' '+width+' ball viewer: actual photo navigation, keyboard, dialog and focus return verified');
  const quick=page.locator('.variant-toolbar .quick-shop');
  await quick.click();
  const drawer=page.locator('dialog.shopping-drawer[open]');
  await drawer.waitFor({state:'visible'});
  assert.equal(await drawer.getAttribute('dir'),locale==='ar'?'rtl':'ltr');
  await drawer.locator('#quick-variant').waitFor({state:'visible'});
  assert.equal(await drawer.locator('.quick-add').isDisabled(),true,'explicit variant selection required');
  await drawer.locator('#quick-variant').selectOption('11');
  await drawer.locator('.quick-add').click();
  const quickRow=drawer.locator('[data-product-id="11"]');
  await quickRow.locator('.stepper button').last().waitFor({state:'visible'});
  await page.waitForFunction(()=>!document.querySelector('[data-product-id="11"] .stepper button:last-child')?.disabled);
  await quickRow.locator('.stepper button').last().click();
  await quickRow.locator('output').filter({hasText:locale==='ar'?'٢':'2'}).waitFor({state:'visible'});
  await quickRow.locator('.remove').click();
  await drawer.locator('.empty').waitFor({state:'visible'});
  await page.keyboard.press('Escape');
  await drawer.waitFor({state:'detached'});
  await page.waitForFunction(()=>document.activeElement?.classList.contains('quick-shop'));
  await page.locator('.arena-header .cart-trigger').click();
  await drawer.locator('.empty').waitFor({state:'visible'});
  await drawer.locator('.close').click();
  await drawer.waitFor({state:'detached'});
  console.log(locale+' '+width+' quick shop: variant selection, cart increase, remove, empty state and focus return verified');
  await page.locator('.variant-ball[data-variant-id="11"]').click();
  await drawer.locator('#quick-variant').waitFor({state:'visible'});
  assert.equal(await drawer.locator('#quick-variant').inputValue(),'11','exact pitch SKU revalidated');
  assert.match(await drawer.locator('.quick-image img').getAttribute('src'),/000000000011/,'quick shop uses assigned variant photo');
  await drawer.locator('.close').click();
  await drawer.waitFor({state:'detached'});
  await page.locator('.variant-back').click();
  await page.locator('.variants-trigger[data-slug="fixture-1"]').waitFor({state:'visible'});
  await page.locator('.advisor-trigger').click();
  const advisor=page.locator('dialog.ball-advisor[open]');
  await advisor.waitFor({state:'visible'});
  assert.equal(await advisor.getAttribute('dir'),locale==='ar'?'rtl':'ltr');
  await advisor.locator('[data-sport="football"]').click();
  await advisor.locator('input[name="advisor-use"]').nth(1).waitFor({state:'visible'});
  await advisor.locator('label.choice').filter({hasText:locale==='ar'?'تدريب':'Training'}).click();
  await advisor.locator('label.choice').filter({hasText:locale==='ar'?'عشب صناعي':'Artificial turf'}).click();
  await advisor.locator('.next').click();
  await advisor.locator('label.choice').filter({hasText:/^5$/}).click();
  await advisor.locator('#advisor-budget').fill('1000');
  await advisor.locator('.next').click();
  await advisor.locator('.empty').waitFor({state:'visible'});
  await advisor.locator('.back').click();
  await advisor.locator('#advisor-budget').fill('1500');
  await advisor.locator('.next').click();
  await advisor.locator('[data-slug="fixture-1"]').waitFor({state:'visible'});
  assert.equal(await advisor.locator('.match').count(),1,'strict advisor match');
  assert.ok(await advisor.evaluate(el=>el.scrollWidth<=el.clientWidth+2),'advisor horizontal overflow');
  await advisor.locator('.match-shop').click();
  await advisor.waitFor({state:'detached'});
  await drawer.locator('#quick-variant').waitFor({state:'visible'});
  assert.equal(await drawer.locator('#quick-variant').inputValue(),'10','recommended SKU revalidated');
  await drawer.locator('.close').click();
  await drawer.waitFor({state:'detached'});
  await page.waitForFunction(()=>document.activeElement?.classList.contains('advisor-trigger'));
  console.log(locale+' '+width+' ball advisor: published use/surface, size, budget, no match, SKU handoff and focus verified');


  // Hovering pitch balls updates the spotlight, including when a dialog closes
  // under the desktop pointer. Select a deterministic pitch product here.
  await page.locator('.pitch-ball[href="'+preview+'/fixture-1"]').click();
  await page.waitForURL(origin+preview+'/fixture-1');
  await page.locator('.premium-product .detail-grid').waitFor({state:'visible'});
  await page.locator('.premium-product .add-cart').waitFor({state:'visible'});
  assert.equal(await page.locator('.premium-product').getAttribute('dir'),locale==='ar'?'rtl':'ltr');
  assert.match(await page.locator('meta[name="robots"]').getAttribute('content'),/noindex/);
  assert.equal(await page.locator('link[rel="canonical"]').count(),0);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2),'premium PDP horizontal overflow');
  const technology=page.locator('app-ball-technology');
  await technology.locator('[data-technology="outerMaterial"]').waitFor({state:'visible'});
  assert.equal(await technology.locator('.layer.active').getAttribute('data-layer'),'outerMaterial');
  assert.equal(await technology.locator('.layer').count(),3);
  assert.match(await technology.locator('figcaption').textContent(),locale==='ar'?/رسم توضيحي/:/Not to scale/);
  const foam=technology.locator('[data-technology="foam"]');
  await foam.scrollIntoViewIfNeeded();
  await foam.press('Enter');
  await technology.locator('[data-technology="foam"][aria-pressed="true"]').waitFor({state:'visible'});
  await technology.locator('.layer.active[data-layer="foam"]').waitFor({state:'visible'});
  assert.match(await foam.textContent(),locale==='ar'?/توسيد تجريبي/:/Fixture cushioning/);
  await technology.locator('[data-technology="construction"]').click();
  await technology.locator('.construction-photo').waitFor({state:'visible'});
  assert.equal(await technology.locator('.layer').count(),0);
  await technology.locator('[data-technology="bladder"]').click();
  await technology.locator('.layer.active[data-layer="bladder"]').waitFor({state:'visible'});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2),'technology horizontal overflow');
  console.log(locale+' '+width+' ball technology: selection, keyboard, published data, conceptual illustration and construction photo verified');
  const gallery=page.locator('.premium-product .gallery');
  assert.equal(await gallery.locator('.thumb').count(),2,'unassigned SKU shows shared photos only');
  const black=page.locator('.premium-product .details').getByRole('button',{name:'Black',exact:true});
  await black.click();
  await gallery.locator('.main-image img[src*="000000000011"]').waitFor({state:'visible'});
  assert.match(await gallery.locator('.main-image img').getAttribute('src'),/000000000011/,'selected SKU photo only');
  assert.equal(await gallery.locator('.thumb').count(),0,'no thumbnails from other SKUs');
  // Match the exact purchasable colour, not an unavailable option containing the same text.
  await page.locator('.premium-product .details').getByRole('button',{name:'White / Red',exact:true}).click();
  await gallery.locator('.thumb').nth(1).click();
  await gallery.locator('.main-image img[src*="000000000012"]').waitFor({state:'visible'});
  assert.match(await gallery.locator('.main-image img').getAttribute('src'),/000000000012/,'unassigned SKU gallery excludes Black photo');
  await page.locator('.premium-product .view-image').click();
  await viewer.waitFor({state:'visible'});
  await viewer.locator('.position').filter({hasText:'2 / 2'}).waitFor({state:'visible'});
  await page.keyboard.press('Escape');
  await viewer.waitFor({state:'detached'});
  await page.waitForFunction(()=>document.activeElement===document.querySelector('.view-image'));
  await page.locator('.premium-product .add-cart').scrollIntoViewIfNeeded();
  const add=page.locator('.premium-product .add-cart');
  await add.click();
  await drawer.locator('[data-product-id="10"]').waitFor({state:'visible'});
  await drawer.locator('.close').click();
  await drawer.waitFor({state:'detached'});
  await page.locator('.premium-product .add-feedback').waitFor({state:'visible'});
  if(width<=900){
   await page.locator('.premium-footer').scrollIntoViewIfNeeded();
   const sticky=page.locator('.sticky-purchase button');
   await sticky.waitFor({state:'visible'});
   await sticky.click();
   await drawer.locator('[data-product-id="10"] output').filter({hasText:locale==='ar'?'٢':'2'}).waitFor({state:'visible'});
   await drawer.locator('.close').click();
   await drawer.waitFor({state:'detached'});
   await page.locator('.sticky-purchase a[href="/cart-preview"]').waitFor({state:'visible'});
  }
  await page.locator('.premium-product app-merchandising a[href="'+preview+'/fixture-3"]').first().waitFor({state:'visible'});
  await page.locator('.premium-header .cart-trigger').click();
  await drawer.locator('.review-cart').click();
  await page.waitForURL(origin+'/cart-preview');
  await page.locator('.premium-cart .cart-item').first().waitFor({state:'visible'});
  assert.equal(await page.locator('.cart-item').count(),1,'shared cart retains the purchased variant');
  assert.equal(await page.locator('.premium-transaction').count(),1);
  assert.equal(await page.locator('.item-name').getAttribute('href'),preview+'/fixture-1');
  assert.equal(await page.locator('app-transaction-progress [aria-current="step"]').count(),1);
  assert.match(await page.locator('meta[name="robots"]').getAttribute('content'),/noindex/);
  await assertLayout(page,locale+' '+width+' premium cart');
  // Classic escape hatch uses exactly the same basket.
  await page.locator('.store-header a[href="/cart"]').click();
  await page.waitForURL(origin+'/cart');
  await page.locator('.cart-item').first().waitFor({state:'visible'});
  assert.equal(await page.locator('.premium-transaction').count(),0);
  assert.equal(await page.locator('.cart-item').count(),1);
  await page.goBack();
  await page.locator('.premium-cart a[href="/checkout-preview"]').waitFor({state:'visible'});
  await page.locator('.premium-cart a[href="/checkout-preview"]').click();
  await page.waitForURL(origin+'/checkout-preview');
  await page.locator('.premium-checkout select[name="governorate"]').waitFor({state:'visible'});
  assert.equal(await page.locator('.premium-transaction').count(),1);
  assert.equal(await page.locator('app-transaction-progress [aria-current="step"]').count(),1);
  assert.equal(await page.locator('.checkout .heading a[href="/cart-preview"]').count(),1);
  assert.match(await page.locator('meta[name="robots"]').getAttribute('content'),/noindex/);
  assert.equal(await page.locator('link[rel="canonical"]').count(),0);
  await page.locator('input[name="name"]').fill('Premium synthetic fixture');
  await page.locator('input[name="phone"]').fill('0100000001'+(width===320?'1':width===390?'2':'3'));
  await page.locator('select[name="governorate"]').selectOption('Giza');
  await page.locator('input[name="city"]').fill('Giza');
  await page.locator('textarea[name="address"]').fill('Synthetic fixture street 22');
  await page.locator('.summary .total').waitFor({state:'visible'});
  await assertLayout(page,locale+' '+width+' premium checkout');
  // Switching language uses the same component, preserves contact details and re-quotes.
  const switchedQuote=page.waitForResponse(r=>r.url().endsWith('/checkout/quote')&&r.request().method()==='POST'&&r.ok());
  await page.locator('.language button[lang="'+(locale==='ar'?'en':'ar')+'"]').click();
  await switchedQuote;
  await page.waitForFunction(dir=>document.querySelector('.store')?.dir===dir,locale==='ar'?'ltr':'rtl');
  assert.equal(await page.locator('input[name="name"]').inputValue(),'Premium synthetic fixture');
  const returnedQuote=page.waitForResponse(r=>r.url().endsWith('/checkout/quote')&&r.request().method()==='POST'&&r.ok());
  await page.locator('.language button[lang="'+locale+'"]').click();
  await returnedQuote;
  await page.waitForFunction(dir=>document.querySelector('.store')?.dir===dir,locale==='ar'?'rtl':'ltr');
  await page.locator('.summary .total').waitFor({state:'visible'});
  await page.locator('input[name="accepted"]').check();
  await page.waitForFunction(()=>!document.querySelector('button[type="submit"].primary')?.disabled);
  await page.locator('button[type="submit"].primary').click();
  await page.waitForURL(origin+'/order');
  await page.getByText(/KORA-\d+/).first().waitFor({state:'visible'});
  console.log(locale+' '+width+' premium checkout: shared cart, classic fallback, currency, language switch, quote acceptance, verification and synthetic COD order verified');
  await page.waitForLoadState('networkidle');
  await page.goto(origin+preview+'/fixture-1');
  await page.locator('.premium-product .add-cart').waitFor({state:'visible'});

  await page.locator('.premium-header a[href="'+shop+'/fixture-1"]').click();
  await page.waitForURL(origin+shop+'/fixture-1');
  await page.locator('app-product-page .detail-grid').waitFor({state:'visible'});
  assert.equal(await page.locator('app-ball-technology').count(),0,'classic PDP unchanged');
  await page.locator('.store-header a[href="'+shop+'"]').click();
  console.log(locale+' '+width+' premium PDP: gallery, shared cart, merchandising, noindex and classic navigation verified');

  await page.waitForURL(origin+shop);
  await page.locator('.store a[href="'+shop+'/fixture-1"]').first().waitFor({state:'visible'});
  assert.equal(new URL(page.url()).pathname,shop,'classic shop remains available');
  console.log(locale+' '+width+' arena preview: separate URL, catalog, mobile layout and noindex verified');
  // The return to the classic shop starts new image/merchandising fixture requests.
  // Wait for those requests before closing their context.
  await page.waitForLoadState('networkidle');
  assert.deepEqual(errors,[],'unexpected browser errors');
  await context.close();
 }
 console.log('Mobile and desktop browser smoke passed: 3 viewport/locale combinations, synthetic COD checkout, tracking, account, support.');
}finally{
 await browser?.close();await new Promise(ok=>server.close(ok));mock.kill();
}
