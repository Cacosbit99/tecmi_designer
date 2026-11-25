/* Inicio creativo: compose the existing Home controls, previews and guarded actions. */
window.UnesCreativeHomeReady = (async () => {
  'use strict';
  await Promise.all([window.UnesEditor.ready,window.UnesProjectStartReady,window.UnesStudioTouchReady]);
  const home=document.querySelector('#homeView');if(!home||home.classList.contains('creative-home'))return;
  const $=s=>home.querySelector(s),make=(tag,cls)=>{const n=document.createElement(tag);if(cls)n.className=cls;return n;};
  home.classList.add('creative-home');
  const header=$('.home-header'),shell=$('.home-shell'),intro=$('.home-intro');
  const search=make('label','creative-search');
  const searchInput=$('#homeSearch'),nativeCreate=$('#homeCreate');
  const resume=$('#resumeEditor'),overview=$('#homeOverview');
  const icons={
    start:'M3 10l9-7 9 7v10h-6v-6H9v6H3z',
    templates:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
    create:'M12 5v14 M5 12h14',
    projects:'M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2z',
    library:'M12 3 3 8l9 5 9-5-9-5z M3 12l9 5 9-5 M3 16l9 5 9-5',
    brand:'M12 3l7 3v5c0 4-3 7-7 10-4-3-7-6-7-10V6z M12 7v7 M8.5 10.5h7',
    providers:'M12 2c.8 6 3.9 9.2 10 10-6.1.8-9.2 4-10 10-.8-6-3.9-9.2-10-10 6.1-.8 9.2-4 10-10z',
    search:'M10.5 17.5a7 7 0 110-14 7 7 0 010 14z M16 16l4.5 4.5',
    settings:'M10 3h4l.5 2.5 2 .9 2.1-1.4 2.8 2.8-1.3 2.2.9 2 2.5.5v4l-2.5.5-.9 2 1.3 2.2-2.8 2.8-2.1-1.4-2 .9-.5 2.5h-4l-.5-2.5-2-.9-2.1 1.4-2.8-2.8 1.3-2.2-.9-2-2.5-.5v-4l2.5-.5.9-2L2.6 7.8 5.4 5l2.1 1.4 2-.9z M15.3 14a3.3 3.3 0 11-6.6 0 3.3 3.3 0 016.6 0z',
    close:'M6 6l12 12 M18 6L6 18',
    publication:'M4 4h16v16H4z',
    story:'M7 2h10v20H7z',
    presentation:'M3 4h18v13H3z M12 17v4 M7 22l5-3 5 3 M10 7l5 3-5 3z',
    poster:'M5 2h14v20H5z M5 17l5-5 4 4 2-2 3 3 M15.5 8h.01',
    infographic:'M5 2h14v20H5z M8 7h8 M8 10h5 M8 18v-3 M12 18v-5 M16 18v-6'
  };
  function icon(kind,viewBox='0 0 24 24'){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    const path=document.createElementNS(svg.namespaceURI,'path');
    svg.setAttribute('viewBox',viewBox);
    svg.setAttribute('aria-hidden','true');
    path.setAttribute('d',icons[kind]);
    svg.append(path);
    return svg;
  }
  function button(label,action,className){
    const node=make('button',className);
    node.type='button';
    node.textContent=label;
    node.onclick=action;
    return node;
  }
  search.append(icon('search'),searchInput);
  header.insertBefore(search,resume);
  const actions=make('div','creative-header-actions');header.append(actions);
  const footer=make('div','creative-sidebar-footer');$('.home-sidebar').insertBefore(footer,$('.home-sidebar>p'));
  const providerButton=$('[data-home="providers"]');
  for(const control of home.querySelectorAll('.home-sidebar [data-home]'))control.prepend(icon(control.dataset.home));
  footer.append(providerButton);
  footer.append(overview);
  const templateShortcut=$('[data-overview="templates"]');if(templateShortcut){templateShortcut.classList.add('creative-template-total');$('#homeTemplateSection .home-section-heading>div').append(templateShortcut);}
  const help=button('? Ayuda y atajos',()=>document.querySelector('#helpBtn')?.click(),'creative-help');
  footer.append(help);

  const dock=make('nav','creative-mobile-dock');
  dock.setAttribute('aria-label','Navegación de Studio Touch');
  home.append(dock);
  const navigate=target=>$('[data-home="'+target+'"]').click();
  const shortcuts=$('.home-create-shortcuts');
  const hero=make('div','tecmi-home-hero');
  const heroContent=make('div','tecmi-hero-copy');
  const heading=$('#homeTitle');
  heading.before(hero);
  const heroCreate=button('＋ Crear diseño',()=>window.UnesProjectStart.open(heroCreate),'tecmi-hero-create');
  heroCreate.setAttribute('aria-haspopup','dialog');
  heroContent.append(heading,$('#homeDescription'),heroCreate);
  const heroArt=make('div','tecmi-hero-art');
  heroArt.setAttribute('aria-hidden','true');
  const featureArt=['infografia','portada','feria'];
  for(const preview of featureArt){
    const img=make('img');
    img.src='/template-gallery/tecmi-'+preview+'.svg';
    img.alt='';
    img.decoding='async';
    heroArt.append(img);
  }
  hero.append(heroContent,heroArt);
  const formatHeading=make('h2','tecmi-format-heading');
  formatHeading.textContent='Crear por formato';
  shortcuts?.before(formatHeading);
  $('#homeProjectsSection').before($('#homeTemplateSection'));
  for(const [target,label] of [['start','Inicio'],['templates','Plantillas'],['create','Crear'],['projects','Proyectos'],['providers','IA']]){
    const node=button('',()=>navigate(target));
    node.dataset.touchHome=target;
    const name=make('span');
    name.textContent=label;
    const picture=make('span','creative-dock-icon');
    picture.append(icon(target));
    node.append(picture,name);
    if(target==='create'){
      node.onclick=()=>window.UnesProjectStart?.open(node);
      node.setAttribute('aria-haspopup','dialog');
    }
    dock.append(node);
  }

  const projectTabs=make('nav','creative-project-tabs');
  projectTabs.setAttribute('aria-label','Proyectos y biblioteca');
  for(const [target,label] of [['projects','Diseños'],['library','Biblioteca']]){
    const node=button(label,()=>navigate(target));
    node.dataset.touchProjects=target;
    projectTabs.append(node);
  }
  const aiStudio=button('Abrir IA Studio',()=>{
    resume.click();
    window.UnesStudioTouch?.openAiStudio();
  },'creative-home-ai');
  aiStudio.id='touchHomeAiStudio';
  intro.after(projectTabs,aiStudio);

  const settings=make('dialog','creative-mobile-settings');
  settings.id='touchHomeSettingsDialog';
  settings.setAttribute('aria-labelledby','touchHomeSettingsTitle');
  const settingsHeader=make('header','creative-settings-header');
  const settingsTitle=make('h2');
  settingsTitle.id='touchHomeSettingsTitle';
  settingsTitle.textContent='Ajustes';
  const closeSettings=button('',()=>settings.close(),'creative-settings-close');
  closeSettings.setAttribute('aria-label','Cerrar ajustes');
  closeSettings.append(icon('close'));
  settingsHeader.append(settingsTitle,closeSettings);
  const settingsAppearance=make('div','creative-settings-appearance');
  const settingsActions=make('div','creative-settings-actions');
  settings.append(settingsHeader,settingsAppearance,settingsActions);
  home.append(settings);
  const gear=button('',()=>settings.showModal(),'creative-settings-trigger');
  gear.id='touchHomeSettings';
  gear.setAttribute('aria-label','Ajustes');
  gear.setAttribute('aria-haspopup','dialog');
  gear.setAttribute('aria-controls',settings.id);
  gear.append(icon('settings','-1 1 26 26'));
  header.append(gear);
  const mobileBrand=button('Kit de marca',()=>navigate('brand'));
  settingsActions.append(mobileBrand);
  settingsActions.addEventListener('click',()=>{
    if(settings.open)settings.close();
  },{capture:true});

  const recentFilters=make('details','creative-recent-filters');
  const recentSummary=make('summary');
  recentSummary.textContent='Filtrar recientes';
  recentFilters.append(recentSummary);
  const filterButtons=$('#homeRecentFilters');
  const projectHeading=filterButtons.parentElement;
  projectHeading.after(recentFilters);

  const media=window.matchMedia?.('(max-width: 760px), (max-width: 1024px) and (pointer: coarse)');
  const mobile=()=>media?.matches===true;
  heading.tabIndex=-1;
  const formatDetails=[];
  let fileSettingsMarker;
  let previousSection=home.dataset.homeSection,focusSection=false;
  function put(node,parent,before=null){
    if(node&&node.parentElement!==parent)parent.insertBefore(node,before);
  }
  function arrange(){
    const appearance=$('.home-header .appearance-controls')||$('.creative-settings-appearance .appearance-controls');
    const files=$('#homeProjectFiles'),fileSettings=$('#homeFileSettings');
    put(nativeCreate,actions);
    if(mobile()){
      put(search,intro.firstElementChild,$('.home-create-shortcuts'));
      put(appearance,settingsAppearance);
      if(fileSettings&&!fileSettingsMarker){
        fileSettingsMarker=document.createComment('creative-home-settings-position');
        fileSettings.before(fileSettingsMarker);
      }
      for(const node of [resume,files,fileSettings,help])put(node,settingsActions);
      put(overview,projectTabs.parentElement,aiStudio);
      put(filterButtons,recentFilters);
    }else{
      put(search,header,actions);
      put(resume,actions,nativeCreate);
      put(appearance,settingsAppearance);
      put(help,footer);
      put(files,footer,help);
      if(fileSettings&&fileSettingsMarker){
        fileSettingsMarker.replaceWith(fileSettings);
        fileSettingsMarker=null;
      }
      put(overview,footer,footer.firstElementChild);
      put(filterButtons,projectHeading,$('#homeAllProjects'));
    }
  }
  function syncSection(){
    const section=home.dataset.homeSection||'start';
    const projectArea=['projects','library'].includes(section);
    dock.querySelectorAll('[data-touch-home]').forEach(node=>{
      const active=node.dataset.touchHome===(projectArea?'projects':section);
      if(active)node.setAttribute('aria-current','page');
      else node.removeAttribute('aria-current');
    });
    projectTabs.hidden=!projectArea;
    projectTabs.querySelectorAll('button').forEach(node=>node.setAttribute('aria-pressed',String(section===node.dataset.touchProjects)));
    aiStudio.hidden=section!=='providers';
    overview.hidden=mobile()?section!=='projects':section!=='start';
    if(section==='start'){
      heading.textContent=mobile()?'¿Qué vas a crear?':'¿Qué vas a diseñar hoy?';
      $('#homeProjectsTitle').textContent=mobile()?'Continúa creando':'Continúa donde lo dejaste';
    }
    $('#homeTemplateSection .home-section-heading h2').textContent=section==='start'?'Plantillas destacadas':'Encuentra tu próxima idea';
  }
  function layout(){
    home.classList.toggle('creative-home-mobile',mobile());
    if(!mobile()&&settings.open)settings.close();
    arrange();
    syncSection();
    for(const {detail,desktopLabel,mobileLabel} of formatDetails)detail.textContent=mobile()?mobileLabel:desktopLabel;
  }
  const layoutObserver=new MutationObserver(arrange);
  for(const target of [header,actions,intro])layoutObserver.observe(target,{childList:true});
  const sectionObserver=new MutationObserver(changes=>{
    if(changes.some(change=>change.attributeName==='data-home-section')){
      syncSection();
      if(previousSection!==home.dataset.homeSection){
        previousSection=home.dataset.homeSection;
        shell.scrollTop=0;
        $('.home-body').scrollTop=0;
        recentFilters.open=false;
        focusSection=mobile();
      }
    }
    if(focusSection&&!home.hasAttribute('aria-busy')&&!home.hidden){
      heading.focus({preventScroll:true});
      focusSection=false;
    }
  });
  sectionObserver.observe(home,{attributes:true,attributeFilter:['data-home-section','aria-busy']});
  media?.addEventListener('change',layout);
  // Illustrative previews come from installed editable templates, never user data.
  const previews={publication:['/template-gallery/tecmi-redes.svg'],story:['/template-gallery/style-taller-modular.png'],presentation:['/template-gallery/tecmi-portada.svg'],poster:['/template-gallery/tecmi-feria.svg'],infographic:['/template-gallery/tecmi-infografia.svg']};
  const mobileDetails={publication:'1080 × 1080',story:'1080 × 1920',presentation:'16:9 o 4:3',poster:'1400 × 2000',infographic:'800 × 2000'};
  for(const button of home.querySelectorAll('[data-create-kind]')){
    const art=make('span','creative-format-art'),copy=make('span','creative-format-copy');
    for(const src of previews[button.dataset.createKind]||[]){const image=make('img');image.src=src;image.alt='';image.decoding='async';art.append(image);}
    const title=button.querySelector('strong'),detail=button.querySelector('small'),plus=make('span','creative-format-plus');plus.textContent='＋';plus.setAttribute('aria-hidden','true');
    formatDetails.push({detail,desktopLabel:detail.textContent,mobileLabel:mobileDetails[button.dataset.createKind]});
    const mobileArt=make('span','creative-format-icon');
    mobileArt.append(icon(button.dataset.createKind));
    copy.append(title,detail,plus);button.replaceChildren(art,mobileArt,copy);button.classList.add('creative-format');
  }
  layout();
  function categories(){
    const root=$('#homeCategories');if(!root.children.length||root.querySelector('#creativeMoreCategories'))return;
    const buttons=[...root.querySelectorAll(':scope>button')],preferred=['Todas','Educación','Eventos','Miniatura de YouTube','Presentaciones'];
    const primary=preferred.map(label=>buttons.find(b=>b.textContent===label)).filter(Boolean),remaining=buttons.filter(b=>!primary.includes(b));
    if(!remaining.length)return;
    const more=make('details','creative-more-categories'),summary=make('summary'),menu=make('div','creative-category-menu');more.id='creativeMoreCategories';
    const selected=remaining.find(b=>b.getAttribute('aria-pressed')==='true');summary.textContent=selected?selected.textContent+' ▾':'Más categorías ▾';
    summary.setAttribute('aria-label','Más categorías de plantillas');menu.append(...remaining);more.append(summary,menu);root.replaceChildren(...primary,more);
  }
  const categoryObserver=new MutationObserver(categories);categoryObserver.observe($('#homeCategories'),{childList:true});categories();
  const closeMenus=event=>{const more=$('#creativeMoreCategories');if(more?.open&&!more.contains(event.target))more.open=false;};
  document.addEventListener('pointerdown',closeMenus);
  home.addEventListener('keydown',event=>{const more=$('#creativeMoreCategories');if(event.key==='Escape'&&more?.open){event.preventDefault();event.stopPropagation();more.open=false;more.querySelector('summary').focus();}});
  window.addEventListener('pagehide',()=>{
    layoutObserver.disconnect();
    sectionObserver.disconnect();
    categoryObserver.disconnect();
    media?.removeEventListener('change',layout);
    document.removeEventListener('pointerdown',closeMenus);
  },{once:true});
  return {ready:true};
})();
