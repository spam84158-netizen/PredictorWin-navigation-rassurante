# Vérification de la livraison

Vérifié ici : compilation production Node réussie, vérification TypeScript sans erreur, 20 tests réussis (moteurs, fichiers, redirections internes, lien HTTPS, validation de toutes les preuves du dernier envoi). Navigation navigateur vérifiée : accueil → connexion, création, récupération, bouton Annuler → choix plateforme, page de réinitialisation et affichage mobile ; aucune erreur JavaScript constatée.

Pas vérifié sans vos clés : inscription réelle, e-mail de confirmation/récupération, connexion Google, application des migrations, upload Storage et validation admin sur VOTRE projet Supabase.

Avant publication :
- Appliquer les étapes du README et configurer vos variables.
- Créer et confirmer deux comptes de test distincts.
- Vérifier que chacun ne voit que ses preuves et ses données.
- Envoyer plusieurs captures et une vidéo ; vérifier leur présence dans le bucket privé proofs.
- Tester un lien vidéo accessible à l'admin (sans uploader vers un autre service depuis l'application).
- Vérifier qu'un utilisateur normal ne peut pas approuver ; approuver avec le compte admin.
- Approuver une partie du lot : l'accès doit rester fermé. Approuver tout le dernier lot : accès ouvert. Envoyer un nouveau lot : accès fermé en attendant validation.
- Tester confirmation, récupération et Google sur le domaine final, puis supprimer les données de test.

Les intégrations Supabase générées et migrations historiques sont conservées sans modification. Le code actif utilise les modules direct-* autonomes ; les anciens modules Cloud/Auth-factory ne sont plus dans le chemin d'exécution. Le ZIP n'a besoin d'aucune clé Lovable.
