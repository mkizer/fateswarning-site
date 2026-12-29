## Site Overview

I've duplicated the "Tuesday The Sky" site for a new project for the band "Fates Warning". Use this source site as a base. Update the brand names, metadata, replace the old news/blog posts (these will become examples, to be replaced with actual content later), and update the navigation links.
Audit and replace old branding with the new, including:

- astro.config.\* (site: '[https://fateswarning.com](https://fateswarning.com)')
- Brand/SEO config files, manifest/favicon references, RSS feed title/description, and social links
- Footer copyright text and default alt-text / og:image paths

Generate a cohesive new color palette based upon this image: src/assets/images/LDGN_cover_art_only.png, and write it to src/components/CustomStyles.astro

- Add a constraint to verify WCAG 2.1 AA contrast ratios (which your Phase 1 protocol requires) when generating the palette from LDGN_cover_art_only.png.

This new site will be for band named Fates Warning  
The URL will be fateswarning.com

This new site should retain all of the features of the source site, even though they may not all be used immediately. The focus will be to get a few key features up and running on the new site in order to migrate from WordPress.

The main theme for the site will use the following:
Site background: src/assets/images/LDGN_cover_art_only.png
Header background: src/assets/images/LDGN_header_background.png
Logo: src/assets/images/LDGN_logo_transparent_sm.png
Footer background: src/assets/images/LDGN_footer_background.png

The band portrait photo to use on the index page is: src/assets/images/band20182.jpg
The album cover to use on the index page is: src/assets/images/c_ldgn.jpg

Here are the major sections to be linked from the menu:

## News

The News feature will still operate like the source site, allowing posts to be made by placing .md or .mdx files in the /src/data/post directory.

## Bio

## Music

Full discography to be imported later. Keep current page as an example.

## Tour

To be imported later, but layout the skeleton for a typical tour dates page. This will also contain an extensive complete tour history (to be converted form the old site and added later).

## Videos

Use the same videos page feature from the source site.

## Images

Use the same images page feature from the source site.
Those photos are in: src/assets/images/gallery

## Contact

Use the same contact page feature as the source site.
