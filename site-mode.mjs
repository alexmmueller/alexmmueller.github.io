// Only generated, explicit configurations may enable collection or a public demo.
export function validateSiteConfig(value){
 if(!value||typeof value!=='object'||Array.isArray(value))return null;
 const {mode,collection_enabled,model,collector_base}=value;
 if(typeof collector_base!=='string')return null;
 if(mode==='demo'&&collection_enabled===false&&model==='./model.demo.json'&&collector_base==='')return Object.freeze({mode,collection_enabled,model,collector_base});
 if(mode==='experiment'&&collection_enabled===true&&model==='./model.json'&&(collector_base===''||/^https:\/\/[^\s/?#]+(?:\/[^\s?#]*)?$/.test(collector_base)))return Object.freeze({mode,collection_enabled,model,collector_base});
 return null;
}
export const collectionAllowed=config=>validateSiteConfig(config)?.mode==='experiment';
export function artifactAllowed(artifact,location,config){
 if(!artifact?.metadata)return false;
 if(artifact.metadata.kind!=='diagnostic')return true;
 if(['localhost','127.0.0.1','[::1]'].includes(location.hostname))return true;
 return validateSiteConfig(config)?.mode==='demo'&&artifact.metadata.version==='demo-pointer-v1';
}
